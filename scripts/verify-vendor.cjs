// Verify the complete reviewed distribution before loading any of its code.
const {createHash}=require('node:crypto')
const {readFileSync,lstatSync}=require('node:fs')
const {resolve}=require('node:path')
const version='13.0.0'
const files=Object.freeze({
  "LICENSE": "15df3015b013b1cf80d70fcc108c59d5acb281dac7571379dc45c4e4e5be4aaf",
  "THIRD_PARTY_NOTICES": "8cdcbe70c9eff247bebb673f13dd0042c7e4fc8e299b9ec34315bd9f3f201b86",
  "mermaid.min.js": "bf855332d909c8a5ec994c173e012110dea009ff1fc5d562cd736a76d4971bc5"
})
function verifyVendor(root=resolve(__dirname,'..')){
  const dir=resolve(root,'vendor','mermaid-'+version)
  for(const [name,digest] of Object.entries(files)) {
    const file=resolve(dir,name)
    try{
      if(!lstatSync(dir).isDirectory()||!lstatSync(file).isFile()||
        createHash('sha256').update(readFileSync(file)).digest('hex')!==digest)throw Error()
    }catch{throw Error('Missing or changed reviewed Mermaid '+version+' file: '+name)}
  }
  const note=readFileSync(resolve(root,'vendor/README.md'),'utf8')
  if(!note.includes('mermaid@'+version)||!note.includes(files['mermaid.min.js']))throw Error('Review vendor/README.md')
  return resolve(dir,'mermaid.min.js')
}
module.exports={verifyVendor,version,files}
