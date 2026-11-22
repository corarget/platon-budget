import React from 'react';
import '@fontsource-variable/inter';
import {createRoot} from 'react-dom/client';
import App from './FreshApp';
import {registerApp} from './pwa';
import {startAppearance} from './appearance';
import {startUiSettingsSync} from './ui-settings-sync';
import './ledger.css';
import './redesign.css';
import './stat-designer.css';
import './settings.css';
import './interactive-layout.css';
import './design-system.css';
const root=document.getElementById('root');
const shoppingSettings=document.getElementById('shopping-settings-root');
if(root){
 startAppearance();
 startUiSettingsSync();
 registerApp();
 createRoot(root).render(<App/>);
}else if(shoppingSettings){
 createRoot(shoppingSettings).render(<App settingsOnly/>);
}
