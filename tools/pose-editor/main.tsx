import { createRoot } from 'react-dom/client';
import { App } from './App';
import { editorCss } from './style';

const style = document.createElement('style');
style.textContent = editorCss;
document.head.appendChild(style);
createRoot(document.getElementById('root')!).render(<App />);
