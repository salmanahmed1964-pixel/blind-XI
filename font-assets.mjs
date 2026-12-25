// Self-hosted, SIL OFL-licensed fonts. The standalone and Worker builds embed
// the assets; the Pages build splits them into cacheable relative files.
import {readFileSync, mkdirSync, copyFileSync} from 'node:fs'
const fonts = [
 ['FONT_INTER_REGULAR','inter-regular.woff2'],
 ['FONT_INTER_BOLD','inter-bold.woff2'],
 ['FONT_BARLOW_BOLD','barlow-condensed-bold.woff2']
]
const licenses=['inter-OFL.txt','barlow-OFL.txt']
function uri(file){return 'data:font/woff2;base64,'+readFileSync('public/fonts/'+file).toString('base64')}
export function embedFonts(css){
 for(const [marker,file] of fonts)css=css.replace(marker,uri(file))
 const notices=licenses.map(f=>readFileSync('public/fonts/'+f,'utf8')).join('\n\n')
 return '/* Bundled font licenses\n'+notices.replaceAll('*/','* /')+'\n*/\n'+css
}
export function externalizeFonts(html,folder){
 mkdirSync(folder+'/fonts',{recursive:true})
 for(const [,file] of fonts){html=html.replaceAll(uri(file),'fonts/'+file);copyFileSync('public/fonts/'+file,folder+'/fonts/'+file)}
 for(const file of licenses)copyFileSync('public/fonts/'+file,folder+'/fonts/'+file)
 return html
}
