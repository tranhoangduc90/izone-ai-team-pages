const clientIds = new URLSearchParams(location.search).getAll('client');
const referrer = document.referrer && new URL(document.referrer).origin;
if (window.parent !== window && referrer === location.origin && clientIds.length === 1 &&
    /^[a-z0-9-]+\.apps\.googleusercontent\.com$/.test(clientIds[0])) {
  function send(kind, credential) {
    window.parent.postMessage({ channel: 'izone-substitute-student-google', kind, credential }, location.origin);
  }
  const sdk = document.createElement('script');
  sdk.src = 'https://accounts.google.com/gsi/client';
  sdk.async = true;
  sdk.addEventListener('error', () => send('error'), { once: true });
  sdk.addEventListener('load', () => {
    try {
      const googleId = window.google.accounts.id;
      googleId.initialize({
        client_id: clientIds[0],
        auto_select: false,
        callback: ({ credential }) => send('credential', credential),
        use_fedcm_for_button: true,
      });
      googleId.renderButton(document.getElementById('google-button'), {
        type: 'standard', size: 'large', text: 'signin_with', locale: 'vi',
      });
      send('ready');
    } catch {
      send('error');
    }
  }, { once: true });
  document.head.append(sdk);
}
