// Paint the distant sky with domain-warped fractal noise, dust lanes and
// point spread functions. No photos, skybox downloads or external textures.
// clang++ -O3 -std=c++17 production/sky.cpp -o .work/sky
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <random>
#include <vector>
using namespace std;
static inline double sq(double x){return x*x;}
static inline double sat(double x){return max(0.,min(1.,x));}
static inline double sm(double x){x=sat(x);return x*x*(3.-2.*x);}
static inline double mix(double a,double b,double f){return a+f*(b-a);}
struct C {
  double r,g,b;
  C operator+(C a) const {return {r+a.r,g+a.g,b+a.b};}
  C operator*(double f) const {return {r*f,g*f,b*f};}
  C operator*(C a) const {return {r*a.r,g*a.g,b*a.b};}
};
C lerp(C a,C b,double f){return a*(1.-f)+b*f;}
constexpr int N=512;
static float field[N][N];
mt19937 generator(708190);
double rnd(){return generator()*(1./4294967296.);}
double gauss(){return sqrt(-2*log(max(1e-10,rnd())))*cos(6.283185*rnd());}
inline double noise(double x,double y) {
  int i=floor(x),j=floor(y);
  double u=sm(x-i),v=sm(y-j);
  const auto &a=field[j&(N-1)], &b=field[(j+1)&(N-1)];
  int l=i&(N-1),r=(i+1)&(N-1);
  return mix(mix(a[l],a[r],u),mix(b[l],b[r],u),v);
}
double mist(double x,double y,int count,double f=.55){
  double v=0,a=.64;
  for(int i=0;i<count;i++){
    v+=noise(x,y)*a;
    double tmp=x*1.60+y*1.27;
    y=y*1.60-x*1.27+22.04; x=tmp+18.27;
    a*=f;
  }
  return v;
}
const int W=3200,H=2048;
vector<C> data0(W*H);
vector<double> density(W*H);
void point(double x,double y,double radius,double magnitude,C tint){
  int n=max(1,(int)ceil(radius*2.2));
  for(int j=max(0,(int)y-n);j<=min(H-1,(int)y+n);j++){
    for(int i=max(0,(int)x-n);i<=min(W-1,(int)x+n);i++){
      double d=sq(i-x)+sq(j-y),k=exp(-1.55*d/sq(radius));
      data0[j*W+i]=data0[j*W+i]+tint*(magnitude*k);
    }
  }
}
int main(int argc,char**argv){
  for(auto &r:field) for(auto &p:r) p=rnd()*2-1;
  for(int j=0;j<H;j++){
    for(int i=0;i<W;i++){
      double y=(double)j/H,x=(i-(double)W*.5)/H;
      double q=x+.68*y-.34;
      double w=y-.50*x;
      double a=mist(x*2+6,y*2+10,6);
      double warp=mist(q*6+15,w*4+2,7,.52);
      double neb=mist(q*14+12.3+warp*.72,w*10+a*.61,8,.62);
      double fine=mist(q*48+17.2+2*neb,w*37+warp*2,6,.63);
      double lane=q+.060*warp+.024*neb-.031*sin(w*9+4);
      double arm=q-.081+.053*warp-.022*neb+.031*sin(w*9);
      double band=exp(-9.*sq(q+.08*a));
      double gas=exp(-33*sq(lane))*(.62+0.38*sin(3.1*w-.32));
      double clump=exp(-85*sq(arm))*.56+.43*exp(-85*sq(lane+.062));
      double rift=exp(-171*sq(lane-.005))*(.53+.46*sin(w*13.1+.9));
      double clouds=mist(q*26+2.8*neb,w*21+2.6*warp,7,.65);
      double black=sat((.25+neb*.98+fine*.32+.34*clouds+.35*warp)*1.2);
      double mass=(gas*.68+clump*.63)*max(.05,.84+.50*a+.44*warp+.31*neb+.44*fine+.13*clouds);
      double base=sm(y*.83+.067*a-.055);
      C c=lerp({4.5,7.0,22.},{28,55,103},base);
      c=c+C{10,16,27}*(sm(y)*(.75-.3*x+.26*a));
      double h=y+.030*mist(4*x+13.1,y*9.1,5)+.012*mist(x*3,y*33,5);
      c=lerp(c,{77,80,141},sm((h-.48)*2.04)*.87);
      c=lerp(c,{167,116,151},sm((h-.73)*3.89)*.92);
      c=lerp(c,{255,185,133},sm((h-.87)*7.3)*(.95-.86*abs(x-.045)));
      c=c+C{21,20,28}*exp(-4.2*sq(x+.22)-68*sq(y-.97));
      c=c+C{16,20,39}*(band*(.68+.49*a+.33*warp+.22*neb));
      c=c+C{10.5,8,19}*(mist(4*x+2,3*y+4,6,.63)+.30*fine);
      double blue=sm(.43+1.17*warp-.31*a-.6*neb);
      C tint=lerp({77,54,76},{44,81,108},blue);
      double fade=1.-sm((y-.66)*3.8);
      c=c+tint*(mass*fade);
      c=c+C{60,44,39}*(sq(max(0.,mass))*.57*fade);
      double dark=black*(gas*.62+.67*rift+.34*clump)+.39*rift;
      c=lerp(c,C{7,10,25},min(.76,dark*.78)*fade);
      double f=mist(x*7.1+2,y*155+warp*.6,4,.56);
      double cloud=sm((f+.17)*1.45)*sm((y-.68)*4.1);
      c=lerp(c,{73,65,117},.43*cloud);
      double edge=1.-min(.30,.28*sq(x)+.084*sq(y-.5));
      c=c*edge;
      double grain=(rnd()+rnd()+rnd()-1.5)*4.8;
      c=c+C{1.,1.,1.}*grain;
      data0[j*W+i]=c;
      density[j*W+i]=sat(.067+mass*.8*fade+band*.075-dark*.45);
    }
  }
  // A mixture of fine, unresolved light in the Milky Way, nearby clusters,
  // and a handful of brighter blue and amber stars. The foreground twinkles live.
  for(int i=0;i<316000;i++){
    double x=rnd()*W,y=rnd()*H;
    double d=density[(int)y*W+(int)x];
    if(i>21000 && rnd()>d) continue;
    double b=pow(rnd(),4.2);
    double str=(i<21000? .76: .28)*(32+190*b)*(1.-sm((y/H-.57)*2.5)*.93);
    double size=(i<21000?.74:.49)+b*(i<21000?.55:.26)+rnd()*.36;
    C tint=lerp({.57,.78,1.0},{1.0,.85,.62},pow(rnd(),2.5));
    if(i<18000 && b>.65) point(x,y,size*3.8,str*.106,tint);
    point(x,y,size,str,tint);
  }
  for(int k=0;k<180;k++){
    double x=rnd()*W,y=rnd()*H*.86;
    double sigma=rnd()*36+8;
    double qd=(1.-sm(y/H))*rnd()*.53;
    for(int i=0;i<280;i++){
      double rx=x+sigma*gauss(),ry=y+sigma*gauss();
      point(rx,ry,.71+rnd()*.44,(22+190*pow(rnd(),5))*qd,{.82,.90,1});
    }
  }
  printf("P6\n%d %d\n255\n",W,H);
  for(auto c:data0){
    auto cv=[](double v)->unsigned char{return (unsigned char)clamp(v+.5,0.,255.);};
    unsigned char col[3]={cv(c.r),cv(c.g),cv(c.b)};
    fwrite(col,1,3,stdout);
  }
}
