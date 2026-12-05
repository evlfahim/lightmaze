export type Lang = 'en' | 'zh'
export const STR = {
  en: {
    title: 'LightMaze', aim: 'Aim', fire: 'Fire', pause: 'Pause', resume: 'Resume',
    mute: 'Mute', unmute: 'Unmute', lang: '中文', floor: 'Floor', targets: 'Targets',
    status: 'Ready', hit: 'Hit!', blocked: 'Blocked', paused: 'Paused',
    hint: 'Move mouse / arrow keys to aim, Space to fire',
  },
  zh: {
    title: '光迷宫', aim: '瞄准', fire: '发射', pause: '暂停', resume: '继续',
    mute: '静音', unmute: '取消静音', lang: 'EN', floor: '楼层', targets: '目标',
    status: '就绪', hit: '命中！', blocked: '阻挡', paused: '已暂停',
    hint: '鼠标/方向键瞄准，空格发射',
  },
} as const
export type StrKey = keyof typeof STR.en
export function t(lang: Lang, key: StrKey): string { return STR[lang][key] }
