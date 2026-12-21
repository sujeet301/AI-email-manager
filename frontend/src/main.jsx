import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/sora';
import '@fontsource-variable/figtree';
import './index.css';
import App from './App';
import { AppProviders } from './app/providers';
import { makeQueryClient } from './lib/queryClient';

const queryClient = makeQueryClient();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AppProviders queryClient={queryClient}>
        <App />
      </AppProviders>
    </BrowserRouter>
  </React.StrictMode>
);
