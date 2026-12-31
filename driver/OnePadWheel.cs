using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using System.Text;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;
using System.Threading;
using System.Collections.Generic;

class Wheel : Form {
 [StructLayout(LayoutKind.Sequential)] struct Device {public IntPtr handle; public uint type;}
 [DllImport("user32.dll")] static extern uint GetRawInputDeviceList([Out] Device[] list,ref uint count,uint size);
 [DllImport("user32.dll",EntryPoint="GetRawInputDeviceInfoW")] static extern uint Info(IntPtr h,uint cmd,[In,Out] uint[] a,ref uint size);
 [DllImport("user32.dll",EntryPoint="GetRawInputDeviceInfoW",CharSet=CharSet.Unicode)] static extern uint DeviceName(IntPtr h,uint cmd,StringBuilder a,ref uint size);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern SafeFileHandle CreateFile(string path,uint access,uint share,IntPtr sa,uint creation,uint flags,IntPtr template);
 [DllImport("hid.dll")] static extern bool HidD_GetFeature(SafeFileHandle h,[In,Out] byte[] data,int len);
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 static IEnumerable<string> Paths(){
   uint count=0,size=(uint)Marshal.SizeOf(typeof(Device));
   GetRawInputDeviceList(null,ref count,size);
   var all=new Device[count];uint n=GetRawInputDeviceList(all,ref count,size);
   if(n>all.Length)yield break;
   foreach(var d in all){
     if(d.type!=2)continue;
     uint len=32;var a=new uint[8];a[0]=len;
     if(Info(d.handle,0x2000000b,a,ref len)==uint.MaxValue||a[5]!=0x1ff42)continue;
     if(!(a[2]==0x1a86&&(a[3]==0xfe09||a[3]==0xfe0a)||a[2]==0x54c&&a[3]==0x9cc))continue;
     len=1024;var path=new StringBuilder(1024);
     if(DeviceName(d.handle,0x20000007,path,ref len)!=uint.MaxValue)yield return path.ToString();
   }
 }
 volatile byte[] incoming;
 volatile bool stop,enabled=true;
 volatile int seen;
 byte[] frame;
 NotifyIcon tray;
 protected override bool ShowWithoutActivation{get{return true;}}
 protected override CreateParams CreateParams{get{var p=base.CreateParams;p.ExStyle|=0x80000|0x20|0x08000000|0x80;return p;}}
 Wheel(){
   FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;TopMost=true;StartPosition=FormStartPosition.Manual;
   TransparencyKey=BackColor=Color.Magenta;DoubleBuffered=true;ClientSize=new Size(480,480);
 }
 void Read(){
   var open=new Dictionary<string,SafeFileHandle>();
   int scan=Environment.TickCount-2000;
   while(!stop){
     if(!enabled){incoming=null;Thread.Sleep(150);continue;}
     if(unchecked(Environment.TickCount-scan)>=1500){
       scan=Environment.TickCount;
       foreach(string path in Paths())if(!open.ContainsKey(path)){
         var h=CreateFile(path,0,3,IntPtr.Zero,3,0,IntPtr.Zero);
         if(!h.IsInvalid)open.Add(path,h);else h.Dispose();
       }
     }
     byte[] next=null;
     foreach(var pair in new List<KeyValuePair<string,SafeFileHandle>>(open)){
       byte[] a=new byte[48];a[0]=12;
       if(!HidD_GetFeature(pair.Value,a,48)||a[1]!=80||a[2]!=1||a[3]!=0xd5||a[47]<24){
         pair.Value.Dispose();open.Remove(pair.Key);continue;
       }
       if(a[4]>0&&a[6]>=4&&a[6]<=16){next=a;break;}
     }
     incoming=next;seen=Environment.TickCount;Thread.Sleep(open.Count==0?250:next==null?18:10);
   }
   foreach(var h in open.Values)h.Dispose();
 }
 void Run(){
   var menu=new ContextMenuStrip();var toggle=new ToolStripMenuItem("显示轮盘"){Checked=true,CheckOnClick=true};
   toggle.CheckedChanged+=delegate{enabled=toggle.Checked;};menu.Items.Add(toggle);
   menu.Items.Add("退出",null,delegate{Application.Exit();});
   tray=new NotifyIcon{Text="OnePad 轮盘 · 等待设备",Icon=SystemIcons.Application,ContextMenuStrip=menu,Visible=true};
   var t=new Thread(Read);t.IsBackground=true;t.Start();
   var timer=new System.Windows.Forms.Timer{Interval=16};
   timer.Tick+=delegate{
     byte[] a=incoming;
     if(!enabled||a==null||unchecked(Environment.TickCount-seen)>350){if(Visible)Hide();return;}
     if(a==frame)return;
     if(Visible&&frame!=null){
       bool same=true;for(int i=4;i<41;i++)if(frame[i]!=a[i]){same=false;break;}
       if(same)return;
     }
     frame=a;
     if(!Visible){
       var bounds=Screen.FromPoint(Cursor.Position).Bounds;
       int size=Math.Min(480,Math.Min(bounds.Width,bounds.Height)*2/3);
       Bounds=new Rectangle(bounds.X+(bounds.Width-size)/2,bounds.Y+(bounds.Height-size)/2,size,size);
       Show();
     }
     Invalidate();
   };
   tray.Text="OnePad 轮盘 · 右键设置";
   timer.Start();Application.Run();stop=true;timer.Dispose();tray.Visible=false;tray.Dispose();
 }
 static string Label(int v){
   if(v<=18)return new[]{"—","L3","↑","↓","←","→","L1","Home","View","R3","A","B","X","Y","R1","Share","Menu","LT","RT"}[v];
   if(v>=36&&v<=71)return "ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890"[v-36].ToString();
   if(v>=72&&v<=89)return new[]{"Enter","Esc","Bksp","Tab","Space","-","=","[","]","\\","#",";","'","~",",",".","/","Caps"}[v-72];
   if(v>=90&&v<=101)return "F"+(v-89);
   if(v>=102&&v<=114)return new[]{"Prt","Scr","Pau","Ins","Home","PgUp","Del","End","PgDn","→","←","↓","↑"}[v-102];
   if(v>=115&&v<=133)return new[]{"Num","N/","N*","N-","N+","N↵","N1","N2","N3","N4","N5","N6","N7","N8","N9","N0","N.","Menu"}[v-115];
   if(v>=136&&v<=139)return "F"+(v-123);
   if(v>=150&&v<=157)return new[]{"Ctrl","Shift","Alt","Win","RCtrl","RShift","RAlt","RWin"}[v-150];
   if(v>=160&&v<=164)return "M"+(v-159);
   return v==170?"滚↑":v==171?"滚↓":"—";
 }
 static string[] icons={"","★","◆","●","▲","♥","✚","⚡","◎","☰","◀","▶","↻","✓","✕","✦"};
 protected override void OnPaint(PaintEventArgs e){if(frame!=null)PaintWheel(e.Graphics,frame);}
 void PaintWheel(Graphics g,byte[] a){
   g.SmoothingMode=SmoothingMode.AntiAlias;g.ScaleTransform(Width/480f,Height/480f);g.TranslateTransform(240,240);
   int n=a[6];float step=360f/n;
   using(var normal=new SolidBrush(Color.FromArgb(21,46,68)))
   using(var pick=new SolidBrush(Color.FromArgb(10,137,124)))
   using(var dot=new SolidBrush(Color.FromArgb(103,245,215)))
   using(var font=new Font("Microsoft YaHei UI",n>12?10:13,FontStyle.Bold))
   using(var align=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center}){
     for(int j=0;j<n;j++){
       float start=step*j-90-step/2+1;double angle=step*j*Math.PI/180;
       using(var path=new GraphicsPath()){
         path.AddArc(-225,-225,450,450,start,step-2);path.AddArc(-90,-90,180,180,start+step-2,2-step);path.CloseFigure();
         g.FillPath(a[5]==j+1?pick:normal,path);
       }
       int icon=a[25+j];string text=icon>0&&icon<icons.Length?icons[icon]:Label(a[9+j]);
       g.DrawString(text,font,Brushes.White,new PointF((float)Math.Sin(angle)*155,-(float)Math.Cos(angle)*155),align);
     }
     g.FillEllipse(normal,-82,-82,164,164);
     g.DrawString(a[5]==0?"取消":"第 "+a[5]+" 区",font,Brushes.White,new PointF(0,0),align);
     g.FillEllipse(dot,(a[7]-128)*1.3f-5,(a[8]-128)*1.3f-5,10,10);
   }
 }
 [STAThread] static void Main(string[] args){
   SetProcessDPIAware();Application.EnableVisualStyles();
   using(var w=new Wheel()){
     if(args.Length==1&&args[0]=="--test"){
       foreach(string path in Paths())GC.KeepAlive(path);
       using(var b=new Bitmap(480,480))using(var g=Graphics.FromImage(b)){
         var a=new byte[48];a[5]=3;a[7]=150;a[8]=100;
         for(int j=0;j<16;j++)a[9+j]=(byte)(36+j);
         foreach(byte n in new byte[]{4,6,8,12,16}){a[6]=n;w.PaintWheel(g,a);}
         if(b.GetPixel(240,80).A==0)Environment.Exit(2);
       }
       return;
     }
     bool first;using(var m=new Mutex(true,"Local\\OnePadWheel115",out first))if(first)w.Run();
   }
 }
}
