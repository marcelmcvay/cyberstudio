// Shared by the content server and browser preview. Only standard reading
// documents opt into recolouring; custom games, canvases and media keep theirs.
export const reportThemeCSS = `
html[data-mrmak-theme=light]:not([data-mak-theme=custom]){color-scheme:light;background-color:#fff;color:#232735}
html[data-mrmak-theme=light]:not([data-mak-theme=custom]),html[data-mrmak-theme=light]:not([data-mak-theme=custom]) body,html[data-mrmak-theme=light]:not([data-mak-theme=custom]) body *{scrollbar-color:#99a2b3 #edf0f4!important;scrollbar-width:thin}
html[data-mrmak-theme=light]:not([data-mak-theme=custom]) ::-webkit-scrollbar-track,html[data-mrmak-theme=light]:not([data-mak-theme=custom]) ::-webkit-scrollbar-corner{background:#edf0f4!important}
html[data-mrmak-theme=light]:not([data-mak-theme=custom]) ::-webkit-scrollbar-thumb{background:#99a2b3!important;border-color:#edf0f4}
html[data-mrmak-theme=light]:not([data-mak-theme=custom])[data-mak-report=document]{
  --mak-bg:#fff!important;--mak-surface:#f5f6f9!important;--mak-border:#202a4020!important;--mak-text:#232735!important;--mak-muted:#505b70!important;--mak-accent:#98445e!important;
  --bg:#fff!important;--card:#f5f6f9!important;--card2:#edf0f5!important;--border:#202a4020!important;
  --surface-1:#fff!important;--surface-2:#f3f5f8!important;--hairline:#202a4020!important;
  --text:#232735!important;--text-bright:#111521!important;--text-dim:#505b70!important;--text-muted:#626d81!important;--muted:#505b70!important;
  --pink:#98445e!important;--blue:#245c9e!important;--purple:#6b48a4!important;--green:#216c45!important;--amber:#80541b!important;--red:#b13643!important;
  --card-glass:linear-gradient(#f8f9fb,#f3f5f8)!important;
}
html[data-mrmak-theme=light]:not([data-mak-theme=custom])[data-mak-report=document] body{background:#fff!important;color:#232735!important}
html[data-mrmak-theme=light]:not([data-mak-theme=custom])[data-mak-report=document] body::before{opacity:0!important}
html[data-mrmak-theme=light]:not([data-mak-theme=custom])[data-mak-report=document] :is(h1,h2,h3,h4,strong){color:#111521!important;border-color:#202a4020!important}
html[data-mrmak-theme=light]:not([data-mak-theme=custom])[data-mak-report=document] :is(.meta,.subtitle,.sub,.muted,.eyebrow,.label,.card-desc,.var-label,.status,.stats small,em){color:#505b70!important}
html[data-mrmak-theme=light]:not([data-mak-theme=custom])[data-mak-report=document] .card-title{color:#111521!important}
html[data-mrmak-theme=light]:not([data-mak-theme=custom])[data-mak-report=document] :is(.card,.mak-card,.obj-card,.verdict,.variant,.title-card,.kpi,main>section,main>header,main>figure){background:#f5f6f9!important;border-color:#202a4020!important;box-shadow:none!important}
html[data-mrmak-theme=light]:not([data-mak-theme=custom])[data-mak-report=document] :is(a,code){color:#98445e!important}
html[data-mrmak-theme=light]:not([data-mak-theme=custom])[data-mak-report=document] :is(pre,code,.flow,th){background:#edf0f5!important;border-color:#202a4020!important}
html[data-mrmak-theme=light]:not([data-mak-theme=custom])[data-mak-report=document] pre code{background:none!important}
html[data-mrmak-theme=light]:not([data-mak-theme=custom])[data-mak-report=document] :is(th,td){color:#232735!important;border-color:#202a4020!important}
html[data-mrmak-theme=light]:not([data-mak-theme=custom])[data-mak-report=document] :is(button,select,summary){color:#232735;border-color:#202a4020}
html[data-mrmak-theme=light]:not([data-mak-theme=custom]) dialog.mak-lightbox{background:#f2f4f7;color:#232735;border-color:#202a4030}
html[data-mrmak-theme=light]:not([data-mak-theme=custom]) .mak-lightbox .mak-lightbox-toolbar{background:#fff;border-color:#202a4030}
html[data-mrmak-theme=light]:not([data-mak-theme=custom]) .mak-lightbox .mak-lightbox-caption,html[data-mrmak-theme=light]:not([data-mak-theme=custom]) .mak-lightbox .mak-lightbox-note{color:#505b70}
html[data-mrmak-theme=light]:not([data-mak-theme=custom]) .mak-lightbox .mak-lightbox-toolbar :is(button,a){background:#f5f6f9!important;color:#232735!important;border-color:#202a4030}
html[data-mak-skin][data-mak-report]:not([data-mak-theme=custom]){background:var(--mak-bg)!important}
html[data-mak-skin][data-mak-report=document]:not([data-mak-theme=custom]) body{--bg:var(--mak-bg)!important;--text:var(--mak-text)!important;--pink:var(--mak-accent)!important;background:var(--mak-bg)!important;color:var(--mak-text)!important}
html[data-mak-skin][data-mak-report=document]:not([data-mak-theme=custom]) :is(h1,h2,h3,h4,strong,th,td){color:var(--mak-text)!important;border-color:var(--mak-border)!important}
html[data-mak-skin][data-mak-report=document]:not([data-mak-theme=custom]) :is(.card,.mak-card,.obj-card,.verdict,.variant,.title-card,.kpi,main>section,main>header,main>figure,pre,.flow){background:var(--mak-surface)!important;border-color:var(--mak-border)!important}
html[data-mak-skin][data-mak-report=document]:not([data-mak-theme=custom]) :is(a,code){color:var(--mak-accent)!important}
`;

/**
 * Puts the Workspace skin's colours on a report, or takes them off. Runs in the
 * report's own page too, so it checks every value and uses nothing from this file.
 */
export function applyReportSkin(root, skin) {
  const names = ['--mak-bg', '--mak-surface', '--mak-border', '--mak-text', '--mak-muted', '--mak-accent'];
  const color = value => typeof value === 'string' && /^(#[0-9a-f]{6}|rgba\([\d., ]{5,40}\))$/i.test(value);
  const valid = !!skin && typeof skin === 'object' && names.every(name => color(skin[name]));
  for (const name of names) {
    if (valid) root.style.setProperty(name, skin[name], 'important');
    else root.style.removeProperty(name);
  }
  if (valid) root.dataset.makSkin = ''; else delete root.dataset.makSkin;
}
