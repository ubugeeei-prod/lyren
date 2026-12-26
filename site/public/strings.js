const {sin,cos,sinh,cosh,abs,pow,PI,atan2,hypot}=Math,tau=PI*2;
function root(x,y,k=0){let r=pow(hypot(x,y),.4),a=.4*atan2(y,x)+tau*k/5;return [r*cos(a),r*sin(a)]}
function point(u,v,k,l){return [...root(cos(u)*cosh(v),-sin(u)*sinh(v),k),...root(sin(u)*cosh(v),cos(u)*sinh(v),l)]}
function rot(p,i,j,a){let X=p[i]*cos(a)-p[j]*sin(a);p[j]=p[i]*sin(a)+p[j]*cos(a);p[i]=X}
function rng(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)}
function transform(n,phase,config){let rnd=rng(93874*n);let a=rnd()*tau,b=rnd()*tau,c=rnd()*tau,d=rnd()*tau,e=rnd()*.85-.425;

 const S=sin(phase*tau),T=cos(phase*tau);
 a+=.118*S+config.dxTilt*.045;b+=.074*(T-1)+config.dyTilt*.03;c+=.029*sin(phase*tau*2);d+=.053*(T-1);
 function view(p){rot(p,0,3,a);rot(p,1,2,b);rot(p,0,2,c);rot(p,1,3,d);rot(p,0,1,e);return p}
 let [x,y]=view([1,0,0,0]), [a1,b1]=view([0,0,1,0]);let f=atan2(y-b1,x-a1)+rnd()*.8-.4+(config.r||0)+.047*S;
 let sc=(470+rnd()*140)*(config.z||1), offx=1095+(config.dx||0),offy=470+(config.dy||0);
 return p=>{view(p);rot(p,0,1,-f);return [offx+sc*(p[0]-(cos(f)*(x+a1)+sin(f)*(y+b1))/2),offy+sc*(p[1]-(-sin(f)*(x+a1)+cos(f)*(y+b1))/2),p[2]]}
}
export function buildGrid(small){
 const lines=[];
 // Store the 4D points once. The view alone changes during the loop.
 for(let [k,l,col] of [[0,0,'#fff0db'],[0,1,'#4a70ff'],[4,0,'#9ab9f3']]){
  for(let axis of [0,1]){
   let N=small?axis?34:68:axis?67:135,M=small?78:136;
   for(let i=0;i<N;i++){
    const t=i/(N-1),edge=(i===0||i===N-1);
    const data=new Float32Array(4*(M+1));
    for(let j=0;j<=M;j++){
     const U=axis?j/M:t, V=axis?t:j/M;
     const u=PI*.25*(1-cos(U*PI)),v=4.8*Math.sign(V-.5)*pow(abs(2*V-1),1.57);
     data.set(point(u,v,k,l),4*j);
    }
    const w=(small?1.55:1.12)*(edge?.9:axis?.54:.78);
    const alpha=(edge?.69:axis?.24:.41)*(k===4?.58:l===1?.98:1);
    lines.push({col,w,alpha,data});
   }
  }
 }
 return lines;
}

function lyra(c,x,y,scale,progress) {
  const stars = [[0,0],[20,20],[54,6],[60,41],[31,63]]
  c.save()
  c.translate(x,y)
  c.scale(scale,scale)
  c.strokeStyle = '#98afe6'
  c.lineWidth = 1.1
  c.globalAlpha = .6 * progress
  c.beginPath()
  for (const i of [0,1,2,3,4,1,3]) c.lineTo(...stars[i])
  c.stroke()
  c.fillStyle = '#fff7e8'
  stars.forEach(([x,y],i) => {
    c.globalAlpha = Math.min(1,Math.max(0,progress*2-i*.23))
    c.beginPath()
    c.arc(x,y,[3.3,1.8,2,2.35,2][i],0,tau)
    c.fill()
  })
  c.restore()
}

export function createSky(c,width,height,background,gpu,lines) {
  const {min,max} = Math
  const small = width <= 800
  const rnd = rng(33288)
  // Rasterize the static stars once on the CPU. Some GPU paths fill the
  // inverse of subpixel arcs, washing out every subsequent frame.
  const paper = background.getContext('2d', {willReadFrequently: true})
  paper.fillStyle = '#0b101d'
  paper.fillRect(0,0,background.width,background.height)
  const ratio = background.width / width
  paper.scale(ratio,ratio)
  for (let i=0;i<min(2600,width*height*.0013);i++) {
    const x = rnd()*width, y = rnd()*height, r = .22 + pow(rnd(),8)*.89
    paper.fillStyle = rnd()<.3 ? '#a7bffc' : '#f1ede2'
    paper.globalAlpha = (.14+.58*rnd())*(x<width*.37 ? .56 : 1)
    paper.beginPath()
    paper.arc(x,y,r,0,tau)
    paper.fill()
  }
  const sx = small ? max(width/1220, .39) : width/1600
  const sy = small ? sx : height/900
  const tx = small ? width*.57 - sx*1080 : 0
  const ty = small ? height*.81 - sy*430 : 0
  const curtain = c.createLinearGradient(0,0,0,height)
  curtain.addColorStop(0,'#0b101d')
  curtain.addColorStop(.48,'#0b101deb')
  curtain.addColorStop(.71,'#0b101d00')
  curtain.addColorStop(.89,'#0b101d00')
  curtain.addColorStop(1,'#0b101ded')

  return function draw([open,turn,title,launch],phase,dxTilt,dyTilt) {
    c.drawImage(background,0,0,width,height)
    const project = transform(11,phase,{r:.065,z:1.09,dy:33,dx:24,dxTilt,dyTilt})
    const [cx,cy] = project([0,0,0,0])
    const basis = Array.from({length:4}, (_,i)=>project([0,1,2,3].map(j=>+(i===j))))
    const axes = basis.map(([x,y,q])=>[x-cx,y-cy,q*600])
    const theta = (1-turn)*2.93, s = sin(theta), t = cos(theta)
    const scale = .015 + open*.985
    const drawn = gpu?.draw(c,width,height,[sx,sy,tx,ty],axes,
      [cx-800,cy-450,1-turn,0],[t,s,scale,launch])
    if (!drawn) {
      const [[a,b,u],[d,e,v],[g,h,w],[k,l,z]] = axes
      c.save()
      c.translate(tx,ty)
      c.scale(sx,sy)
      c.globalCompositeOperation = 'lighter'
      for (const {col,w:weight,alpha,data:p} of lines) {
        c.strokeStyle = col
        c.lineWidth = weight
        c.globalAlpha = alpha*launch*(.02+.98*scale)
        c.beginPath()
        for (let i=0;i<p.length;i+=4) {
          const X = cx-800+p[i]*a+p[i+1]*d+p[i+2]*g+p[i+3]*k
          const Y = cy-450+p[i]*b+p[i+1]*e+p[i+2]*h+p[i+3]*l
          const Z = p[i]*u+p[i+1]*v+p[i+2]*w+p[i+3]*z
          const depth = Y*s+Z*t
          const lens = 1/(1+max(-.67,(1-turn)*depth/3200))
          const x = 800+X*lens*(.2+.8*launch)
          const y = 450+scale*(Y*t-Z*s)*lens
          if (i) c.lineTo(x,y)
          else c.moveTo(x,y)
        }
        c.stroke()
      }
      c.restore()
    }
    if (small) {
      c.fillStyle = curtain
      c.fillRect(0,0,width,height)
    }
    const x = small ? width*.16 : 779*sx
    const y = small ? height*.72 : 358*sy
    lyra(c,x+dxTilt*6,y+dyTilt*6,small ? .69 : max(.69,.95*min(sx,sy)),title)
  }
}
