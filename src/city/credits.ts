// Both sources remain visible on the map. The game keeps a separate menu
// entry, and the same notices travel in the exported PNG description.
const portal='https://portal.csdi.gov.hk/'
const api='https://tools.csdi.gov.hk/csdi-webpage/apidoc/3d-spatial-data-api'
const osm='https://www.openstreetmap.org/copyright'
const odbl='https://opendatacommons.org/licenses/odbl/1-0/'
const shore='https://github.com/alex-au-922/harbour-walk/blob/main/public/city/bay/shore.bin'
const extract='https://download.geofabrik.de/asia/china/hong-kong.html'
const link=(url:string,text:string)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`
export const mapAttribution=`${link(portal,'© 香港特區政府地政總署')} · ${link(osm,'© OpenStreetMap')}`

export const photoCredits=[
  'Victoria Harbour Walk - simulated city. Terrain, 3D models and pedestrian network adapted from Lands Department.',
  'Source: Common Spatial Data Infrastructure (CSDI) Portal. '+portal,
  'Lands Department 3D Spatial Data API: '+api,
  'Copyright The Government of the Hong Kong Special Administrative Region and the respective rights holders.',
  'Street and coastline data copyright OpenStreetMap contributors. '+osm,
  'The adapted OpenStreetMap database is available under ODbL 1.0. '+odbl,
  'Download the adapted OpenStreetMap layers (gzip JSON): '+shore,
].join('\n')

// The masthead, credits and licence names are available without loading
// any third-party site.
const harbour=`<svg aria-hidden="true" viewBox="0 0 202 68" fill="none" stroke-linejoin="round" stroke-linecap="round">
  <circle cx="122" cy="25" r="13" fill="#ffda8a"/>
  <path d="M1 51h16v-9h6v-7h7v11h9V26l11-9v29h7V33h8v18h7V18l3-9h3V4h4v5h3l3 9v24h8v-6h7v9h8v-5h6v11h20V34h11v9h9V30h7v20h24" stroke="#8bcbe1" stroke-width="1.3"/>
  <path d="M41 28l7 10M41 38l7-12M76 15v21m8-21v21M30 55h30m-17 5h7m44-3h15m24 1h40m-27 5h15" stroke="#8bcbe1" opacity=".68"/>
  <path d="M111 48h42l-6 6h-30zM116 48v-6h32v6m-29-6v-5h25v5m-13-5v-5h4v5" fill="#152a40" stroke="#ffdc92" stroke-width="1.5"/>
  <path d="M121 45h20m-15 14h11m-18 4h9" stroke="#ffdc92" stroke-dasharray="2 3" stroke-width="1.6"/>
</svg>`

export const creditsContent=`
  <section>
    <h2>地形、建築同行人路網</h2>
    <p>© 香港特別行政區政府地政總署。三維模型、地形同行人路網取自${link(portal,'空間數據共享平台（CSDI）')}，經裁剪、座標轉換同簡化後製成遊戲場景。原始數據嘅知識產權屬政府及相關機構所有。</p>
    <p class="credit-links">${link(api,'三維空間數據 API')}${link(portal+'csdi-webpage/doc/TNC','CSDI 使用條款')}${link(portal+'csdi-webpage/dataset/landsd_rcd_1671676915450_88604','三維模型')}${link('https://www.landsd.gov.hk/en/spatial-data/open-data/kf_dtm.html','五米數碼地形模型')}${link(portal+'csdi-webpage/dataset/landsd_rcd_1637222018065_52265','行人路網')}${link('https://3d.map.gov.hk/','Open3Dhk')}</p>
  </section>
  <section>
    <h2>街道同海岸線</h2>
    <p>© ${link(osm,'OpenStreetMap contributors')}。香港資料由 ${link(extract,'Geofabrik')} 提供，裁剪同轉換後嘅 OpenStreetMap 資料庫沿用 ${link(odbl,'ODbL 1.0')} 授權。</p>
    <p>${link(shore,'下載街道同海岸線等圖層')}（shore.bin，gzip 壓縮嘅 JSON）。檔內另附水池高度同遊戲碰撞資料，唔屬於 OSM 圖層。</p>
  </section>
  <section>
    <h2>海港聲景</h2>
    <p>預設配樂《Harbour Lights》用 OpenAI Sound 生成。房主另選嘅 YouTube 影片由官方播放器播放。</p>
    <p>海浪、腳步、船笛同煙花聲由程式合成。人群背景聲剪輯自 unfa 嘅 ${link('https://commons.wikimedia.org/wiki/File:211146_unfa_another-crowd.flac','Another Crowd')}（${link('https://creativecommons.org/publicdomain/zero/1.0/','CC0')}）。</p>
  </section>
  <section>
    <h2>場景製作</h2>
    <p>人物頭模由 ${link('https://github.com/makehumancommunity/mpfb2/blob/33c2ef9af463d4e3c245026dfb5e27902584102c/LICENSE.md#c-the-license-for-the-bundled-assets','MakeHuman MPFB 嘅 CC0 資料')}裁剪同調整。相片捏面用 Google MediaPipe Tasks Vision 同 Face Landmarker。</p>
    <p>場景以 ${link('https://threejs.org/','Three.js')} 繪製。外牆、地磚、燈飾同煙花由程式生成，部分人物同材質素材由 OpenAI ImageGen 同 Gemini 生成。</p>
  </section>
  <p class="credit-note">街景、交通同演出都係模擬效果，請勿用作實地導航。</p>`

type Licences={project:string,thirdParty:string,mediaPipe:string}

// Keep the licence files as the single source of truth. Text goes in a
// <pre> element, never in an attribute or interpreted as HTML.
export function licenceSections(files:Licences){
  const details=(title:string,source:string)=>{
    const text=source.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    return `<details><summary>${title}</summary><pre lang="en">${text}</pre></details>`
  }
  return `<section>
    <h2>程式授權同聲明</h2>
    <p>本作嘅 MIT 授權只涵蓋原創程式碼。原創美術、音效同配樂《Harbour Lights》可以隨遊戲複製、打包、分發、展示同播放，包括商用遊戲部署。請保留鳴謝、素材來源同本使用許可，唔可以將素材單獨出售或收入素材包出售。第三方內容、地圖同測繪數據沿用各自條款。</p>
    ${details('原創程式碼 · MIT',files.project)}
    ${details('第三方聲明 · Three.js、jose 同 MediaPipe',files.thirdParty)}
    ${details('MediaPipe · Apache 2.0 同附加聲明',files.mediaPipe)}
  </section>`
}

export function mountCredits(button:HTMLButtonElement,closeIcon:string,files:Licences){
  const dialog=document.createElement('dialog')
  dialog.id='credits'
  dialog.setAttribute('aria-labelledby','credits-title')
  dialog.innerHTML=`
    <div class="credit-heading">
      <h1 id="credits-title">鳴謝</h1>${harbour}
      <button autofocus type="button" id="close-credits" aria-label="關閉鳴謝">${closeIcon}</button>
    </div>
    <div class="credit-scroll" tabindex="0" role="region" aria-label="資料來源同授權">${creditsContent}${licenceSections(files)}</div>`
  document.body.append(dialog)
  const scroll=dialog.querySelector<HTMLElement>('.credit-scroll')!
  button.setAttribute('aria-haspopup','dialog')
  button.setAttribute('aria-controls',dialog.id)
  button.onclick=()=>{
    dialog.showModal()
    scroll.scrollTop=0
  }
  dialog.querySelector('button')!.onclick=()=>dialog.close()
  dialog.onclick=e=>{
    if(e.target!==dialog)return
    const b=dialog.getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()
  }
}
