import {readFileSync} from 'node:fs'
const vendor=()=> '/* '+readFileSync('node_modules/phaser/LICENSE.md','utf8').replaceAll('*/','* /')+' */\n'+readFileSync('node_modules/phaser/dist/phaser.min.js','utf8')
export function embedPhaser(page){
 const source=vendor().replace(/<\/script/gi,'<\\/script')
 return page.replace('<script>',()=>'<script type="application/x-phaser" id="warmupPhaserSource">'+source+'</script>\n<script>')
}
export function phaserVendor(){return vendor()}
