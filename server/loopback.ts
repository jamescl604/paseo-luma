// Built on demand with the Windows .NET Framework compiler. No audio leaves this process.
export const source = String.raw`
using System;
using System.Threading;
using System.Diagnostics;
using System.Runtime.InteropServices;

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Devices {}
[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface Enumerator {
 void EnumEndpoints();
 void Default(int flow,int role,out Device device);
}
[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface Device {
 void Activate(ref Guid iid,int context,IntPtr param,[MarshalAs(UnmanagedType.IUnknown)] out object instance);
 void Store();
 void Id([MarshalAs(UnmanagedType.LPWStr)]out string id);
}
[ComImport, Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface Audio {
 void Init(int mode,int flags,long duration,long period,IntPtr format,IntPtr session);
 void BufferSize();void Latency();void Padding();void Supported();
 void Mix(out IntPtr format);
 void Period();void Start();void Stop();void Reset();void Event();
 void Service(ref Guid iid,[MarshalAs(UnmanagedType.IUnknown)] out object capture);
}
[ComImport, Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface Capture {
 void Buffer(out IntPtr ptr,out int frames,out int flags,IntPtr position,IntPtr stamp);
 void Release(int frames);
 void Size(out int frames);
}
class Meter {
 double low,mid,level,bass,high,average,pulse,peak;
 // Constant-Q band-pass filters. Energy is accumulated per output packet.
 readonly double[] centers={65,160,400,1000,2500,6300};
 readonly double[] g=new double[6],a1=new double[6],a2=new double[6],z1=new double[6],z2=new double[6],energy=new double[6];
 public Meter(int rate=48000){
   for(int j=0;j<6;j++){
     double w=2*Math.PI*Math.Min(rate*.45,centers[j])/rate, alpha=Math.Sin(w)/2.4;
     g[j]=alpha/(1+alpha);a1[j]=-2*Math.Cos(w)/(1+alpha);a2[j]=(1-alpha)/(1+alpha);
   }
 }
 int count,hold;
 public void Feed(double v,double a,double b) {
   for(int j=0;j<6;j++){
     double y=g[j]*v+z1[j];
     z1[j]=z2[j]-a1[j]*y;z2[j]=-g[j]*v-a2[j]*y;energy[j]+=y*y;
   }
   low+=a*(v-low); mid+=b*(v-mid);
   level+=v*v; bass+=low*low; high+=(v-mid)*(v-mid); count++;
 }
 static int Scale(double v){return (int)Math.Min(1000,Math.Max(0,1000*v));}
 public void Emit(){
   double n=Math.Max(1,count), rms=Math.Sqrt(level/n), kick=Math.Sqrt(bass/n);
   // Slowly release gain between peaks. Limit amplification during silence.
   peak=Math.Max(rms,peak*.985);
   double gain=Math.Min(8,.14/Math.Max(.001,peak));
   if(--hold<=0 && kick>average*1.45+.003){pulse=Math.Min(1,kick*gain*10);hold=4;}
   average+=.14*(kick-average);
   Console.Write("{0} {1} {2} {3}",Scale(rms*gain*4),Scale(kick*gain*6),Scale(pulse),Scale(Math.Sqrt(high/n)*gain*10));
   for(int j=0;j<6;j++){
     Console.Write(" "+Scale(Math.Sqrt(energy[j]/n)*gain*(6+j*1.5)));energy[j]=0;
   }
   Console.WriteLine();
   count=0;level=bass=high=0;pulse*=.61;
 }
 static void Main(string[] args){
   if(args.Length>0 && args[0]=="test"){
     var test=new Meter();
     for(int k=0;k<24;k++){for(int i=0;i<2400;i++)test.Feed(k%4==0?.25*Math.Sin(i*2*Math.PI*test.centers[k/4]/48000):0,.02,.35);test.Emit();}
     return;
   }
   // Stop even if the parent is killed without running its cleanup.
   var watchdog=new Thread(()=>{Console.ReadLine();Environment.Exit(0);});
   watchdog.IsBackground=true;watchdog.Start();
   var devices=(Enumerator)new Devices();
   Device device; devices.Default(0,1,out device);
   string current;device.Id(out current);
   object obj;Guid id=typeof(Audio).GUID;
   device.Activate(ref id,23,IntPtr.Zero,out obj);
   Audio client=(Audio)obj;
   IntPtr fmt;client.Mix(out fmt);
   int tag=Marshal.ReadInt16(fmt)&65535,channels=Marshal.ReadInt16(fmt,2),rate=Marshal.ReadInt32(fmt,4);
   int stride=Marshal.ReadInt16(fmt,12),bits=Marshal.ReadInt16(fmt,14);
   if(tag==65534)tag=Marshal.ReadInt32(fmt,24);
   bool fp=tag==3 && bits==32;
   if(!fp && !(tag==1 && bits==16))throw new Exception("Unsupported playback format");
   client.Init(0,0x20000,2000000,0,fmt,IntPtr.Zero);
   Marshal.FreeCoTaskMem(fmt);
   id=typeof(Capture).GUID;client.Service(ref id,out obj);Capture capture=(Capture)obj;
   double a=1-Math.Exp(-2*Math.PI*155/rate), b=1-Math.Exp(-2*Math.PI*3600/rate);
   var m=new Meter(rate);byte[] bytes=new byte[rate*stride];
   var clock=Stopwatch.StartNew();int ticks=0;
   client.Start();
   while(true){
     int frames;capture.Size(out frames);
     while(frames>0){
       int flags;IntPtr data;
       capture.Buffer(out data,out frames,out flags,IntPtr.Zero,IntPtr.Zero);
       if((flags&2)==0){
         Marshal.Copy(data,bytes,0,frames*stride);
         for(int i=0;i<frames;i++){
           double v=0;
           for(int c=0;c<channels;c++)v+=fp?BitConverter.ToSingle(bytes,i*stride+c*4):BitConverter.ToInt16(bytes,i*stride+c*2)/32768.0;
           m.Feed(v/channels,a,b);
         }
       }
       capture.Release(frames);capture.Size(out frames);
     }
     if(clock.ElapsedMilliseconds>=50){
       m.Emit();clock.Restart();
       if(++ticks%40==0){
         Device d;devices.Default(0,1,out d);string name;d.Id(out name);
         Marshal.ReleaseComObject(d);
         if(current!=name){client.Stop();Environment.Exit(2);}
       }
     }
     Thread.Sleep(8);
   }
 }
}
`;
