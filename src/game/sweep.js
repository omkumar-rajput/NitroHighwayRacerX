/* 
• closest point to player (z = 0) from prevZ to z.
• catches objects that move past player in one frame.
*/

export function closestZOnStep(prevZ, z) { 
    if (!Number.isFinite(prevZ)) return z;
    const lo = Math.min(prevZ, z);
    const hi = Math.max(prevZ, z);
    return Math.min(Math.max(0, lo), hi);
}