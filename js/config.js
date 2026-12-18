// SynapseLens backend connection (Supabase).
// The publishable key is meant to be public: every table is protected by
// Row Level Security on the server. NEVER put the secret key in this file.
window.SL_CONFIG = {
  supabaseUrl: 'https://xturqbtuuwadvrfdommn.supabase.co',
  supabaseKey: 'sb_publishable_ZAmw65qcHBoWIfRZlXmgHA_OW9PBvHe',
};

// The site moved to synapselens.vercel.app — send old GitHub Pages visitors there.
(function () {
  if (location.hostname === 'itzsomnath.github.io') {
    var path = location.pathname.replace(/^\/SynapseLens/i, '') || '/';
    location.replace('https://synapselens.vercel.app' + path + location.search + location.hash);
  }
})();
