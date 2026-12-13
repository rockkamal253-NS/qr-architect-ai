/* Join truthy class names: cx('a', cond && 'b') → 'a b' */
export const cx = (...cls) => cls.filter(Boolean).join(' ');
