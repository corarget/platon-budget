import React from 'react';
import '@fontsource-variable/inter';
import {createRoot} from 'react-dom/client';
import App from './FreshApp';
import {registerApp} from './pwa';
import {startAppearance} from './appearance';
import {startUiSettingsSync} from './ui-settings-sync';
import {migrateLegacyRoute} from './tracker-route';
import './ledger.css';
import './redesign.css';
import './stat-designer.css';
import './settings.css';
import './interactive-layout.css';
import './phase-2-navigation.css';
import './phase-3-screens.css';
import './phase-4-settings.css';
import './design-system.css';
import {auditDesignSystem} from './design-system-audit';
const root=document.getElementById('root');
const shoppingSettings=document.getElementById('shopping-settings-root');
if(root){
 if(new URLSearchParams(location.search).has('design-audit')){
  window.addEventListener('load',()=>setTimeout(()=>console.table(auditDesignSystem()),800),{once:true});
 }
 startAppearance();
 startUiSettingsSync();
 registerApp();
 createRoot(root).render(<App/>);
}else if(shoppingSettings){
 createRoot(shoppingSettings).render(<App settingsOnly/>);
}
