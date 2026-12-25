export const WAGON_TYPES = {
  hopper:       { id: 'hopper',       label: 'Open Hopper Coal',   color: '#8a3b26', textColor: '#ffffff', topView: 'hopper', length: 42, width: 15 },
  box:          { id: 'box',          label: 'Boxcar',             color: '#e4e4e0', textColor: '#111111', topView: 'box', length: 42, width: 9 },
  tank:         { id: 'tank',         label: 'Tank Car',           color: '#c0c0c0', textColor: '#111111' },
  refrigerator: { id: 'refrigerator', label: 'Refrigerator Car',   color: '#f5f5f5', textColor: '#111111' },
  flatcar:      { id: 'flatcar',      label: 'Flatcar',            color: '#d9c89e', textColor: '#111111' },
  // 73 ft centerbeam flatcar for bundled lumber; served only by 'lumber' industries.
  centerbeam:   { id: 'centerbeam',   label: 'Centerbeam Flatcar', color: '#5d4a3a', textColor: '#ffffff', topView: 'centerbeam', length: 58, width: 13 }
};

export const WAGON_LIST = Object.values(WAGON_TYPES);
