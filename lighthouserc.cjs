// Audit the exact production PartyServer landing assets locally. Three runs
// reduce noise; Lighthouse's default mobile profile exercises slower devices.
module.exports={ci:{
 collect:{staticDistDir:'dist/party/public',url:['http://localhost/index.html'],numberOfRuns:3,
  settings:{chromeFlags:'--no-sandbox --disable-dev-shm-usage',onlyCategories:['performance','accessibility','best-practices','seo']}},
 assert:{assertions:{
  'categories:performance':['error',{minScore:0.70,aggregationMethod:'median'}],
  'categories:accessibility':['error',{minScore:0.9,aggregationMethod:'median'}],
  'largest-contentful-paint':['warn',{maxNumericValue:4000,aggregationMethod:'median'}],
  'cumulative-layout-shift':['error',{maxNumericValue:0.1,aggregationMethod:'median'}],
  'total-blocking-time':['warn',{maxNumericValue:600,aggregationMethod:'median'}]
 }},
 upload:{target:'filesystem',outputDir:'quality-reports/lighthouse'}
}}
