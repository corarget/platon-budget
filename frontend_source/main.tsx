import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './FreshApp';
import {registerApp} from './pwa';
import './desk.css';
import './glassy-theme.css';
registerApp();
createRoot(document.getElementById('root')!).render(<App/>);
