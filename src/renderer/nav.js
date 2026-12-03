// Ponte para as telas navegarem sem importar app.js (evita import circular).
let impl = () => {};
export const definirNavegar = (fn) => { impl = fn; };
export const navegar = (id, params) => impl(id, params);
