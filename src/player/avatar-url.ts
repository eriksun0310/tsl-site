/**
 * 角色模型網址（Microsoft Rocketbox Male_Adult_20，MIT 授權）。放在獨立檔案，不會連帶 import three.js。
 * 開發伺服器上，網址加 ?avatar=<glb 路徑> 可以換角色試看（審稿頁、測試頁都適用）；正式版沒有這個行為。
 */
const DEV_OVERRIDE = import.meta.env.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('avatar') : null;
export const DEFAULT_AVATAR_URL = DEV_OVERRIDE || `${import.meta.env.BASE_URL}avatar/male_adult_20.glb`;
