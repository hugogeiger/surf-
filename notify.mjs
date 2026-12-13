// Alerte surf du soir : envoie une notification « Demain : <spot> » sur ton téléphone (via ntfy).
// Lancé chaque soir par GitHub Actions (voir LISEZMOI.md). Réglages dans config.json.
import fs from "node:fs";

// ===== MOTEUR (règles, calculs, fiabilité) : identique dans l’appli et dans l’alerte du soir =====
var SPOTS=[
{n:"Les Lecques",c:"Saint-Cyr-sur-Mer",lat:43.165,lon:5.705,off:[20,90],ok:[225,300],sw:[180,315],min:.4,max:4,f:.7,lvl:"Tous niveaux en petit, experts quand ça monte",note:"Courants forts par gros temps : ne jamais surfer seul.",cam:"https://www.surf-report.com/webcams/les-lecques-s1098.html"},
{n:"Cap Saint-Louis",c:"Saint-Cyr-sur-Mer",lat:43.170,lon:5.675,off:[315,50],sw:[135,225],min:.6,max:2.4,f:.8,lvl:"Expérimentés",note:"Pointe de droite sur reef, oursins et rochers."},
{n:"Cassis",c:"Cassis",lat:43.205,lon:5.538,off:[20,70],sw:[135,225],min:.3,max:1.8,f:.9,lvl:"Plutôt intermédiaires",note:"Pointe de gauche capricieuse, très fréquentée."},
{n:"La Ciotat – Arène Cros",c:"La Ciotat",lat:43.180,lon:5.645,off:[20,70],sw:[90,180],min:.3,max:2,f:1,lvl:"Tous niveaux",note:"Marche mieux avec du Nord-Est.",cam:"http://www.laciotat.info/webcams-de-la-ciotat",camTxt:"Webcams de La Ciotat (pas pile sur le spot)"},
{n:"La Ciotat – Le Liouquet",c:"La Ciotat",lat:43.175,lon:5.605,off:[250,340],sw:[90,180],min:.3,max:2,f:.9,lvl:"À confirmer",note:"Longue gauche un peu molle.",cam:"http://www.laciotat.info/webcams-de-la-ciotat",camTxt:"Webcams de La Ciotat (pas pile sur le spot)"},
{n:"Le Prado",c:"Marseille",lat:43.245,lon:5.372,off:[20,110],ok:[285,345],sw:[225,330],min:.3,max:1.2,f:.8,lvl:"Débutants acceptés",note:"Plage urbaine entre digues et épis.",cam:"https://www.surf-report.com/webcams/le-prado-s1050.html"},
{n:"Carro",c:"Martigues",lat:43.320,lon:5.038,off:[340,20],sw:null,min:.3,max:2,f:.7,lvl:"Intermédiaire à expérimenté",note:"Reçoit toutes les houles. Attention au courant.",cam:"https://www.surf-report.com/webcams/carro-martigues-s1097.html"},
{n:"Tamaris",c:"Côte Bleue",lat:43.322,lon:5.080,off:[340,20],sw:[135,225],min:.4,max:2,f:.6,lvl:"À confirmer",note:"Reef de la Côte Bleue."},
{n:"Sausset-les-Pins",c:"Côte Bleue",lat:43.318,lon:5.113,off:[290,40],ok:[150,200],sw:[100,250],min:.3,max:1.5,f:.7,lvl:"Tous niveaux",note:"Vagues abordables à l’est du port. Gauche de La Dalle dangereuse."},
{n:"Bandol",c:"Bandol",lat:43.120,lon:5.745,off:[290,340],sw:[180,270],min:.6,max:1.8,f:.6,lvl:"Experts",note:"Reefs dans les baies, attention aux rochers.",cam:"https://windy.com/webcams/1698640461",camTxt:"Webcam de Bandol (Windy)"},
{n:"Six-Fours – Brutal Beach",c:"Six-Fours-les-Plages",lat:43.088,lon:5.779,off:null,sw:null,min:.3,max:1.2,f:.7,lvl:"Tous niveaux",note:"Meilleures vagues vers la digue de l’Est, après le mistral.",cam:"https://www.surf-report.com/webcams/brutal-beach-six-fours-s1004.html",camTxt:"Webcams autour de Six-Fours et Toulon"}
];
var FOND={"Les Lecques":"Sable, bancs de sable","Cap Saint-Louis":"Reef (roche), oursins","Cassis":"Reef irrégulier","La Ciotat – Arène Cros":"Reef, à vérifier","La Ciotat – Le Liouquet":"Reef","Le Prado":"Sable, entre digues et épis","Carro":"Reef","Tamaris":"Reef","Sausset-les-Pins":"Reef de gros galets","Bandol":"Reef irrégulier, rochers","Six-Fours – Brutal Beach":"Sable"};
var DEMO=[{h:7,wd:70,kn:9,sd:150,hs:.85,tp:5},{h:10,wd:60,kn:14,sd:150,hs:.75,tp:5},{h:14,wd:120,kn:11,sd:150,hs:.6,tp:5},{h:17,wd:200,kn:8,sd:160,hs:.45,tp:5}];
var HOURS=[],NAMES=["Nord","Nord-Est","Est","Sud-Est","Sud","Sud-Ouest","Ouest","Nord-Ouest"];
for(var q=6;q<=19;q++)HOURS.push(q);
var SUN={rise:7.85,set:16.95};
var DAYKEY="dem",SUNS={},NOWH=(+new Date().toLocaleString("en-GB",{timeZone:"Europe/Paris",hour:"2-digit",hour12:false}))%24;
function daylight(t){return t.h+.5>=SUN.rise&&t.h<=SUN.set-.5}
function usable(t){return daylight(t)&&!(DAYKEY==="auj"&&t.h<NOWH)}
function defaultDay(){return NOWH<14?"auj":"dem"}
function setDay(k){DAYKEY=k;SPOTS.forEach(function(s){var x=s.days&&s.days[k];s.slots=x?x.slots:[];s.alt=x?x.alt:null;s.water=x?x.water:null});if(SUNS[k])SUN=SUNS[k]}
function fh(x){var h=Math.floor(x),m=Math.round((x-h)*60);if(m===60){h++;m=0}return h+" h "+(m<10?"0":"")+m}
function inArc(d,a){if(!a)return true;var s=a[0],e=a[1];return s<=e?(d>=s&&d<=e):(d>=s||d<=e)}
function angDiff(a,b){var d=Math.abs(a-b)%360;return d>180?360-d:d}
var FB=[];
function fbOf(s){return FB.filter(function(x){return x.spot===s.n})}
function like(a,b){return Math.abs(a.hs-b.hs)<=.3&&angDiff(a.wd,b.wd)<=50&&Math.abs(a.kn-b.kn)<=6&&(a.sd==null||b.sd==null||angDiff(a.sd,b.sd)<=45)&&(!a.tp||!b.tp||Math.abs(a.tp-b.tp)<=2)}
function seen(s,t){return fbOf(s).filter(function(x){return x.cond&&like(x.cond,t)}).sort(function(a,b){return b.ts-a.ts})}
function fbMatch(s,t){var l=seen(s,t);if(!l.length)return 0;var m=0;l.forEach(function(x){m+=x.rating});m/=l.length;return m>=3.5?1:(m<=2.5?-1:0)}
function fbBonus(s,t){return 12*fbMatch(s,t)}
function fbBias(s){var l=fbOf(s).filter(function(x){return typeof x.size==="number"});if(l.length<3)return 1;var m=0;l.forEach(function(x){m+=x.size});return 1+.15*m/l.length}
var WL={1:"pas terrible",3:"correct",5:"ça valait le coup"},SZ={"-1":"plus petites que prévu","0":"comme prévu","1":"plus grosses que prévu"},SH={"-1":"elles cassaient trop vite","0":"elles cassaient bien","1":"elles étaient trop molles"};
function agoTxt(ts){var d=Math.floor((Date.now()-ts)/864e5);return d<1?"aujourd’hui":d<14?"il y a "+d+" jour"+(d>1?"s":""):d<60?"il y a "+Math.round(d/7)+" semaines":"il y a "+Math.round(d/30)+" mois"}
function seenTxt(x){
  var c=x.cond,dt=new Date(x.ts).toLocaleDateString("fr-FR",{weekday:"short",day:"numeric",month:"short"});
  var r=[WL[x.rating]||"",typeof x.size==="number"?"vagues "+SZ[x.size]:"",typeof x.shape==="number"?SH[x.shape]:""].filter(Boolean).join(", ");
  return "Même prévision que le "+dt+" ("+agoTxt(x.ts)+") : "+f1(c.hs)+" m"+(c.tp?" à "+c.tp+" s":"")+", vent "+de(compass(c.wd))+" "+Math.round(c.kn*1.852)+" km/h. Ce jour-là : "+r+"."
}
function fbBiasTxt(s){var b=fbBias(s),p=Math.round((b-1)*100);return Math.abs(p)>=5?" Tes retours : ici les vagues sont souvent "+(p<0?"plus petites":"plus grosses")+" que prévu (taille corrigée de "+(p>0?"+":"")+p+" %).":""}
function fbStats(s){
  var l=fbOf(s);if(!l.length)return null;
  var sum=0;l.forEach(function(x){sum+=x.rating});
  return {n:l.length,avg:sum/l.length,good:l.filter(function(x){return x.rating>=4&&x.cond})}
}
function fbGoodTxt(s){
  var st=fbStats(s);if(!st||!st.good.length)return "";
  var hs=st.good.map(function(x){return x.cond.hs}),kn=0,sx=0,sy=0;
  st.good.forEach(function(x){kn+=x.cond.kn;sx+=Math.cos(x.cond.wd*Math.PI/180);sy+=Math.sin(x.cond.wd*Math.PI/180)});
  var wd=(Math.atan2(sy,sx)*180/Math.PI+360)%360;
  return " Tes bonnes sessions : "+f1(Math.min.apply(null,hs))+" à "+f1(Math.max.apply(null,hs))+" m, vent "+de(compass(wd))+" vers "+Math.round(kn/st.good.length)+" nœuds."
}
function rulesTxt(s){
  var st=fbStats(s);
  return !st?"Vent, houle et taille jouable utilisés pour le verdict : tirés de sources web, pas encore confirmés par tes sessions":st.n<3?"Tirés de sources web. "+st.n+" session"+(st.n>1?"s":"")+" de toi : encore trop peu pour confirmer":"Tirés de sources web, affinés par tes "+st.n+" sessions"
}
function shortName(s){return s.n.split(" – ")[0]}
function subName(s){return s.n.indexOf(" – ")>0?s.n.split(" – ")[1]:""}
var DAYS=[{d:"auj",l:"Aujourd’hui"},{d:"hier",l:"Hier"}];
function score(s,t){
  var h=t.hs*fbBias(s),sz;
  if(h<s.min)sz=Math.max(0,h/s.min);
  else if(h<=s.max)sz=.7+.3*Math.min(1,(h-s.min)/(Math.min(s.max,1.2)-s.min+.001));
  else sz=Math.max(.3,1-(h-s.max)*.4);
  var dir=inArc(t.sd,s.sw)?1:.2,w;
  if(s.off){w=inArc(t.wd,s.off)?(t.kn>22?.4:t.kn>15?.85:1):(s.ok&&inArc(t.wd,s.ok)?(t.kn>24?.35:t.kn>16?.6:.8):(t.kn<8?.7:.35))}
  else{w=t.kn<12?1:.4}
  return Math.max(0,Math.min(100,Math.round(100*sz*(.25+.75*dir)*w)+fbBonus(s,t)))
}
function best(s){
  if(!s.slots||!s.slots.length)return null;
  var sc=s.slots.map(function(t){return usable(t)?score(s,t):-1}),m=Math.max.apply(null,sc);
  if(m<0)return null;
  var k=sc.indexOf(m);
  return {v:m,t:s.slots[k],h:s.slots[k].hs,sc:sc,k:k}
}
function compass(d){return NAMES[Math.round((d%360)/45)%8]}
function de(n){return /^[EO]/.test(n)?"d’"+n:"de "+n}
function au(n){return /^[EO]/.test(n)?"à l’"+n:"au "+n}
function f1(x){return x.toFixed(1).replace(".",",")}
function verdict(v){return v>=65?["go","Ça vaut le réveil"]:v>=40?["ok","Jouable"]:["meh","Rien de spécial"]}
function board(h){return h<.5?"Longboard ou mousse":h<1?"Longboard ou fish":"Shortboard"}
function suit(t){return t<14?"Combi 5/4, cagoule et chaussons":t<17?"Combi 4/3 et chaussons":t<20?"Combi 3/2":"Shorty"}
function hr(t){return t.h+" h"}
function per(t){return t.tp?" à "+t.tp+" s":""}
function kind(t){return !t.tp?"Houle":t.tp<=6?"Clapot court":t.tp<10?"Houle moyenne":"Houle longue"}
function dots(n){return "●●●".slice(0,n)+"○○○".slice(0,3-n)}
function sunTxt(){return "Lever "+fh(SUN.rise)+" · coucher "+fh(SUN.set)}
function windStory(s){
  var u=s.slots.filter(usable);if(!u.length)return "";
  var a=u[0],ch=null,i;
  for(i=1;i<u.length;i++){if(angDiff(a.wd,u[i].wd)>=40){ch=u[i];break}}
  var tx="Vent "+de(compass(a.wd))+", "+a.kn+" nœuds";
  if(ch){
    tx+=", il passe "+au(compass(ch.wd))+" vers "+ch.h+" h";
    if(s.off){var o1=inArc(a.wd,s.off),o2=inArc(ch.wd,s.off);if(o1&&!o2)tx+=" : fini le vent de terre";else if(!o1&&o2)tx+=" : il devient vent de terre"}
  }else{
    var mx=Math.max.apply(null,u.map(function(t){return t.kn})),k=u.filter(function(t){return t.kn===mx})[0];
    tx+=(mx-a.kn>=5)?", monte à "+mx+" nœuds vers "+k.h+" h":", stable"
  }
  return tx+"."
}
function altAt(s,h){if(!s.alt)return null;for(var i=0;i<s.alt.length;i++)if(s.alt[i].h===h)return s.alt[i];return null}
function reliab(s,b){
  var why=[],lvl,tot=0,same=0,t=b.t,a=altAt(s,t.h);
  s.slots.forEach(function(u){if(!usable(u))return;var x=altAt(s,u.h);if(!x)return;tot++;if(verdict(score(s,u))[0]===verdict(score(s,x))[0])same++});
  if(tot>0){
    var r=same/tot;lvl=r>=.8?3:r>=.5?2:1;
    why.push(r>=.8?"Les deux modèles donnent presque le même verdict":r>=.5?"Les deux modèles sont d’accord une bonne partie de la journée":"Les deux modèles ne s’accordent pas");
    if(a){
      if(angDiff(t.wd,a.wd)>45||Math.abs(t.kn-a.kn)>5)why.push("Vent à "+hr(t)+" : "+t.kn+" nœuds "+de(compass(t.wd))+" contre "+Math.round(a.kn)+" nœuds "+de(compass(a.wd)));
      if(Math.abs(t.hs-a.hs)>Math.max(.15,.25*t.hs))why.push("Vagues à "+hr(t)+" : "+f1(t.hs)+" m contre "+f1(a.hs)+" m")
    }
  }else{lvl=2;why.push("Un seul modèle disponible : pas de second avis")}
  if(t.tp&&t.tp<=6){lvl=Math.max(1,lvl-1);why.push("Clapot de vent local : il dépend du vent prévu, donc moins sûr qu’une houle lointaine")}
  return {lvl:lvl,label:["","incertaine","moyenne","bonne"][lvl],why:why}
}
function interp(h){
  var A=DEMO,i=0;
  if(h<=A[0].h)return A[0];
  if(h>=A[A.length-1].h)return A[A.length-1];
  while(A[i+1].h<h)i++;
  var a=A[i],b=A[i+1],f=(h-a.h)/(b.h-a.h);
  return {wd:f<.5?a.wd:b.wd,kn:Math.round(a.kn+(b.kn-a.kn)*f),sd:a.sd,hs:a.hs+(b.hs-a.hs)*f,tp:a.tp}
}
function useDemo(){
  SUNS={hier:{rise:7.85,set:16.95},auj:{rise:7.85,set:16.95},dem:{rise:7.85,set:16.95}};
  SPOTS.forEach(function(s,i){
    s.days={};var p=i%4;
    [["hier",.7],["auj",.9],["dem",1]].forEach(function(kv){
      var sl=HOURS.map(function(h){var t=interp(h);return {h:h,wd:t.wd,kn:t.kn,sd:t.sd,hs:t.hs*s.f*kv[1],tp:t.tp}});
      s.days[kv[0]]={slots:sl,water:16,alt:sl.map(function(t){return {h:t.h,wd:p===2?(t.wd+70)%360:t.wd,kn:p===3?t.kn+6:t.kn,sd:t.sd,hs:p===1?t.hs*1.35:p===3?t.hs*.6:t.hs,tp:t.tp}})}
    })
  })
}
function pick(h,name,model){return h[name]||h[name+"_"+model]}
function build(ms,ws,tm,mModel,wModel){
  return SPOTS.map(function(s,i){
    var m=ms[i].hourly,w=ws[i].hourly,out=[],water=null;
    var hh_=pick(m,"wave_height",mModel),dd_=pick(m,"wave_direction",mModel),pp_=pick(m,"wave_period",mModel),tt_=pick(m,"sea_surface_temperature",mModel);
    var ws_=pick(w,"wind_speed_10m",wModel),wd_=pick(w,"wind_direction_10m",wModel);
    if(!hh_||!ws_||!wd_)return {slots:[],water:null};
    HOURS.forEach(function(hh){
      var key=tm+"T"+(hh<10?"0":"")+hh+":00",k=m.time.indexOf(key),j=w.time.indexOf(key);
      if(k<0||j<0||hh_[k]==null||ws_[j]==null||wd_[j]==null)return;
      out.push({h:hh,wd:wd_[j],kn:Math.round(ws_[j]),sd:dd_&&dd_[k]!=null?dd_[k]:180,hs:hh_[k],tp:Math.round((pp_&&pp_[k])||0)});
      if(tt_&&tt_[k]!=null)water=tt_[k]
    });
    return {slots:out,water:water}
  })
}
function arr(x){return Array.isArray(x)?x:[x]}
function useLive(r){
  function pd(k){return new Date(Date.now()+k*864e5).toLocaleDateString("sv-SE",{timeZone:"Europe/Paris"})}
  var ms=arr(r[0]),ws=arr(r[1]),ok=0;
  SPOTS.forEach(function(s){s.days={}});
  [["hier",-1],["auj",0],["dem",1]].forEach(function(kv){
    var dt=pd(kv[1]),P=build(ms,ws,dt,"",""),A=null;
    try{if(r[2]&&r[3])A=build(arr(r[2]),arr(r[3]),dt,"ecmwf_wam025","ecmwf_ifs025")}catch(e){A=null}
    SPOTS.forEach(function(s,i){
      s.days[kv[0]]={slots:P[i].slots,water:P[i].water,alt:A&&A[i].slots.length?A[i].slots:null};
      if(kv[0]!=="hier"&&P[i].slots.length)ok++
    });
    try{
      var dl=ws[0].daily,k=dl.time.indexOf(dt);
      if(k>=0){var f=function(x){return +x.slice(11,13)+ +x.slice(14,16)/60};SUNS[kv[0]]={rise:f(dl.sunrise[k]),set:f(dl.sunset[k])}}
    }catch(e){}
  });
  return ok>0
}
// ===== FIN DU MOTEUR =====

// ===== ALERTE DU SOIR ET DU MATIN =====
var CONF={serveur_ntfy:"https://ntfy.sh",soir:true,matin:true,heure_soir:19,heure_matin:6,seuil_spot:40,si_rien_a_surfer:"ricochets",phrase_lac:"Prépare les ricochets, c’est un lac",spots:[],alertes_speciales:[]};
try{CONF=Object.assign(CONF,JSON.parse(fs.readFileSync(new URL("./config.json",import.meta.url),"utf8")))}catch(e){console.log("config.json absent ou illisible : réglages par défaut")}
var TOPIC=process.env.NTFY_TOPIC||"",APP=process.env.APP_URL||"",FORCE=process.env.FORCE||"";

function parisHour(){return (+new Date().toLocaleString("en-GB",{timeZone:"Europe/Paris",hour:"2-digit",hour12:false}))%24}
function moment(){
  if(FORCE)return FORCE==="matin"?"matin":"soir";
  var h=parisHour();
  if(CONF.soir&&h===+CONF.heure_soir)return "soir";
  if(CONF.matin&&h===+CONF.heure_matin)return "matin";
  return null
}
function json2(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json()}
async function charger(){
  var la=SPOTS.map(function(s){return s.lat}).join(","),lo=SPOTS.map(function(s){return s.lon}).join(",");
  var mq="https://marine-api.open-meteo.com/v1/marine?latitude="+la+"&longitude="+lo+"&hourly=wave_height,wave_direction,wave_period,sea_surface_temperature&timezone=Europe%2FParis&forecast_days=3&past_days=1";
  var wq="https://api.open-meteo.com/v1/forecast?latitude="+la+"&longitude="+lo+"&hourly=wind_speed_10m,wind_direction_10m&daily=sunrise,sunset&wind_speed_unit=kn&timezone=Europe%2FParis&forecast_days=3&past_days=1";
  var opt=function(u){return fetch(u).then(json2).catch(function(){return null})};
  var r=await Promise.all([fetch(mq).then(json2),fetch(wq).then(json2),opt(mq+"&models=ecmwf_wam025"),opt(wq+"&models=ecmwf_ifs025")]);
  if(!useLive(r))throw new Error("Aucune donnée météo")
}
async function envoyer(titre,message,priorite,tags){
  console.log("\n>> "+titre+"\n"+message+"\n");
  if(!TOPIC){console.log("(NTFY_TOPIC non défini : rien n’est envoyé, simple affichage)");return}
  var corps={topic:TOPIC,title:titre,message:message,priority:priorite||3,tags:tags||["ocean"]};
  if(APP)corps.click=APP;
  var r=await fetch(CONF.serveur_ntfy.replace(/\/$/,"")+"/",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(corps)});
  if(!r.ok)throw new Error("ntfy a répondu "+r.status)
}
function resume(s,b){
  var t=b.t,rl=reliab(s,b),sub=subName(s),eau=s.water==null?"":"Eau à "+Math.round(s.water)+" °, "+suit(s.water).toLowerCase()+". ";
  return (sub?sub+" · ":"")+hr(t)+", "+f1(b.h)+" m"+per(t)+" ("+kind(t).toLowerCase()+" "+de(compass(t.sd))+")\n"+windStory(s)+"\n"+eau+board(b.h)+".\nFiabilité "+rl.label+" "+dots(rl.lvl)+"\n"+sunTxt()
}
function alertesSpeciales(mot2){
  var out=[];
  (CONF.alertes_speciales||[]).forEach(function(a){
    if(a.actif===false)return;
    var s=SPOTS.filter(function(x){return x.n===a.spot})[0];if(!s)return;
    var hit=s.slots.filter(function(t){
      if(!usable(t))return false;
      if(a.vent_de!=null&&a.vent_a!=null&&!inArc(t.wd,[a.vent_de,a.vent_a]))return false;
      if(a.houle_de!=null&&a.houle_a!=null&&!inArc(t.sd,[a.houle_de,a.houle_a]))return false;
      if(a.noeuds_min!=null&&t.kn<a.noeuds_min)return false;
      if(a.noeuds_max!=null&&t.kn>a.noeuds_max)return false;
      if(a.taille_min!=null&&t.hs<a.taille_min)return false;
      if(a.taille_max!=null&&t.hs>a.taille_max)return false;
      if(a.periode_max!=null&&t.tp>a.periode_max)return false;
      return true
    })[0];
    if(hit)out.push({titre:"Alerte : "+a.nom,msg:s.n+" "+mot2+" vers "+hit.h+" h : "+f1(hit.hs)+" m"+per(hit)+", vent "+de(compass(hit.wd))+" "+hit.kn+" nœuds.\n"+windStory(s)})
  });
  return out
}
async function main(){
  var mom=moment();
  if(!mom){console.log("Ce n’est ni l’heure de l’alerte du soir ni celle du matin : rien à faire.");return}
  var mot=mom==="matin"?"Aujourd’hui":"Demain",mot2=mom==="matin"?"aujourd’hui":"demain";
  await charger();
  setDay(mom==="matin"?"auj":"dem");
  var noms=CONF.spots||[];
  var res=SPOTS.filter(function(s){return !noms.length||noms.indexOf(s.n)>=0||noms.indexOf(shortName(s))>=0}).map(function(s){return {s:s,b:best(s)}}).filter(function(r){return r.b}).sort(function(a,b){return b.b.v-a.b.v});
  var lead=res[0];
  if(lead&&lead.b.v>=+CONF.seuil_spot){
    var v=verdict(lead.b.v),corps=resume(lead.s,lead.b);
    var autres=res.slice(1,3).filter(function(r){return r.b.v>=+CONF.seuil_spot}).map(function(r){return shortName(r.s)+" "+hr(r.b.t)});
    if(autres.length)corps+="\nAussi : "+autres.join(", ");
    await envoyer(mot+" : "+shortName(lead.s),corps,v[0]==="go"?4:3,["ocean"])
  }else if(CONF.si_rien_a_surfer!=="silence"||FORCE){
    var corps2=mot+" : rien d’intéressant à surfer."+(lead?"\nMeilleur essai : "+lead.s.n+", "+hr(lead.b.t)+", "+f1(lead.b.h)+" m"+per(lead.b.t)+".":"");
    await envoyer(CONF.phrase_lac,corps2,2,["duck"])
  }else console.log("Rien à surfer et réglage « silence » : pas de notification.");
  for(var a of alertesSpeciales(mot2))await envoyer(a.titre,a.msg,4,["rotating_light"])
}
main().catch(function(e){console.error("Erreur :",e.message);process.exit(1)});
