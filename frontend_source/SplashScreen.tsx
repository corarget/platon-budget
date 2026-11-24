import {useEffect} from 'react';

export default function SplashScreen({onDone}:{onDone:()=>void}) {
 useEffect(()=>{const id=window.setTimeout(onDone,1850);return()=>window.clearTimeout(id)},[onDone]);
 return <div className="brand-splash" role="status" aria-label="Platon загружается">
  <div className="brand-splash__scene">
   <div className="brand-splash__glass">
    <div className="brand-splash__logo"><img src="./logo.svg" alt="Platon"/></div>
    <span className="brand-splash__shine"/>
   </div>
  </div>
  <div className="brand-splash__wordmark">platon<span>.</span></div>
 </div>;
}