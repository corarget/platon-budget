import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './FreshApp';
import {registerApp} from './pwa';
import {startAppearance} from './appearance';
import './ledger.css';
startAppearance();
registerApp();
createRoot(document.getElementById('root')!).render(<App/>);
