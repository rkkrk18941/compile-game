// the few loops that have to run sample by sample
#include <math.h>
#include <stdlib.h>
#include <string.h>
// state variable filter with a moving centre: mode 0 low, 1 band, 2 high
void svf(const double*x,const double*f,double q,int mode,double*y,int n,double sr){double l=0,b=0;for(int i=0;i<n;i++){double fc=f[i];if(fc>sr*.45)fc=sr*.45;double g=tan(M_PI*fc/sr),k=1/q,a1=1/(1+g*(g+k));double v3=x[i]-l,v1=a1*b+g*a1*v3,v2=l+g*v1;b=2*v1-b;l=2*v2-l;y[i]=mode==0?v2:mode==1?v1*k:x[i]-k*v1-v2;}}
// a plucked string: loop of f Hz, t60 of the lowest partial, bright 0..1, pluck position
void pluck(double f,double t60,double bright,double pos,unsigned seed,double*y,int n,double sr){
 double P=sr/f;int N=(int)floor(P-.5-1e-6);double fr=P-.5-N; // half a sample from the averaging filter
 double*d=calloc(N+4,8);srand(seed);double lp=0;for(int i=0;i<N;i++){double r=rand()/(double)RAND_MAX*2-1;lp+= (0.25+0.7*bright)*(r-lp);d[i]=lp;}
 int c=(int)(pos*N);if(c<1)c=1;double*e=malloc(N*8);for(int i=0;i<N;i++)e[i]=d[i]-(i>=c?d[i-c]:0);memcpy(d,e,N*8);free(e);
 double g=pow(10,-3*P/(t60*sr)),s=.5-.32*bright*0-0.0,a=(1-fr)/(1+fr),xz=0,yz=0,prev=0;int w=0;
 for(int i=0;i<n;i++){double v=d[w];double av=(1-s)*v+s*prev;prev=v;double z=a*av+xz-a*yz;xz=av;yz=z;d[w]=g*z;y[i]=v;if(++w>=N)w=0;}free(d);}
// many bubbles: each a tone that rises while it dies away
void bubbles(const double*t,const double*f,const double*a,const double*rise,int m,double*y,int n,double sr){for(int k=0;k<m;k++){int s=(int)(t[k]*sr);double d=.13*pow(f[k],.86)*1.6+.0072*pow(f[k],1.32),ph=0;for(int i=0;;i++){int j=s+i;if(j>=n)break;double u=i/sr,e=exp(-d*u);if(e<1e-4)break;double at=u<.0015?u/.0015:1;ph+=2*M_PI*f[k]*(1+rise[k]*d*u*.1)/sr;if(j>=0)y[j]+=a[k]*e*at*sin(ph);}}}
// voices: saw waves with a slow vibrato, summed
void voices(const double*f,const double*det,const double*vr,const double*vd,int m,double*y,int n,double sr){for(int k=0;k<m;k++){double p=fmod(k*.377,1),v=k*1.7;for(int i=0;i<n;i++){v+=2*M_PI*vr[k]/sr;double ff=f[k]*det[k]*(1+vd[k]*sin(v)),dt=ff/sr;p+=dt;if(p>=1)p-=1;double s=2*p-1;if(p<dt){double x=p/dt;s-=x+x-x*x-1;}else if(p>1-dt){double x=(p-1)/dt;s-=x*x+x+x+1;}y[i]+=s;}}}
