export function readTrackerRoute(hash = location.hash) {
 const [screen, overlay] = hash.split('~', 2);
 const legacy = screen === '#settings' || screen.startsWith('#settings/');
 const [panel, section = ''] = (legacy ? screen.slice(1) : overlay ?? '').split('/');
 return {
  screen: legacy || screen === '#' ? '' : screen,
  settings: panel === 'settings' ? section : null,
 };
}

export function settingsHref(section = '') {
 const {screen} = readTrackerRoute();
 return `${screen || '#'}~settings${section ? '/' + section : ''}`;
}

export function changesTrackerScreen(event: HashChangeEvent) {
 return readTrackerRoute(new URL(event.oldURL).hash).screen !== readTrackerRoute(new URL(event.newURL).hash).screen;
}
