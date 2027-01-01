// Compact, bounded history uses publicly revealed player names only. It is
// advisory, never a roster restriction and never includes unrevealed lots.
const RECENT_PLAYER_LIMIT=96
function playerHistoryId(name){
 let h=2166136261
 for(const c of String(name).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'')){h=Math.imul(h^c.charCodeAt(0),16777619)}
 return (h>>>0).toString(16).padStart(8,'0')
}
function cleanRecent(value){
 const items=typeof value==='string'&&value.length<=RECENT_PLAYER_LIMIT*9?value.split('.'):Array.isArray(value)?value.slice(-RECENT_PLAYER_LIMIT):[]
 return [...new Set(items.filter(x=>typeof x==='string'&&/^[a-f0-9]{8}$/.test(x)))].slice(-RECENT_PLAYER_LIMIT)
}
function mergeRecent(previous,ids=[]){
 const next=cleanRecent(ids),set=new Set(next)
 return cleanRecent(cleanRecent(previous).filter(id=>!set.has(id)).concat(next))
}
// Shared between all transports and the local solo game.
const JOURNEY_TIMER_CHOICES=[0,30,45,60,90]
function normalizeJourneyTimer(value){return JOURNEY_TIMER_CHOICES.includes(value)?value:0}
// Room moderator identity is independent of the original network owner (role -1).
function roomHost(g,role){
 return role===-1?!(g.hostSeat>0):!!g.duel&&role>0&&role===g.hostSeat
}
function roomMeta(g){
 return {hostSeat:g.hostSeat||0,restartVotes:g.teams.map((_,i)=>!!g.restartVotes?.[i])}
}
function clearRoomSeat(g,seat){
 if(g.hostSeat===seat)g.hostSeat=0
 g.restartVotes=g.teams.map(()=>false)
}
function roomAction(g,role,m,now){
 const me=partySeat(role)
 if(!g.duel||!g.lobbyEnabled||me<0||me>=g.teams.length||m.present?.[me]!==true)return 'Join as a connected manager first.'
 if(m.type==='transferHost'){
  if(!roomHost(g,role)||m.rev!==g.revision)return 'Only the current host can transfer privileges.'
  if(m.seat===me||!partyPresent(g,m,m.seat))return 'Choose another connected manager.'
  g.hostSeat=m.seat;g.revision++;return
 }
 // Votes are reversible and idempotent. Only an authenticated manager can vote.
 if(m.rev!==g.revision||![0,1].includes(m.amount))return 'Check the latest vote.'
 if(!g.restartVotes)g.restartVotes=g.teams.map(()=>false)
 g.restartVotes[me]=!!m.amount
 if(g.restartVotes.every(Boolean)&&g.teams.every((_,i)=>m.present?.[i]===true)){
  const error=action(g,g.hostSeat||-1,{type:'reset',rev:g.revision},now)
  if(error)return error
  g.restartVotes=g.teams.map(()=>false)
 }else g.revision++
}
// Shared lobby state. The transport authenticates the seat; clients cannot set another manager's readiness.
function lobbyData(g){
 return g.lobbyState||(g.lobbyState={epoch:1,ready:g.teams.map(()=>false),seq:0,messages:[],lastChat:g.teams.map(()=>0)})
}
function lobbyView(g){
 if(g.phase!=='lobby')return null
 const l=lobbyData(g);return {epoch:l.epoch,ready:l.ready.slice(),seq:l.seq,messages:l.messages.slice()}
}
const roomEmojiKeys=['var','bus','bargain','bottle','topbins','redcard']
// One room transcript survives kickoff and rematches; chat never advances the game revision.
function roomChatView(g){
 if(!g.lobbyEnabled||g.solo)return null
 const l=lobbyData(g);return {epoch:l.epoch,seq:l.seq,messages:l.messages.slice()}
}
function resetLobbyRound(g,prior=g.lobbyState){
 if(!g.lobbyEnabled)return
 g.lobbyState={epoch:(prior?.epoch||0)+1,ready:g.teams.map(()=>false),seq:prior?.seq||0,messages:prior?.messages||[],lastChat:g.teams.map(()=>0)}
}
function clearLobbyReady(g,seat){
 if(g.phase!=='lobby'||!lobbyData(g).ready[seat])return false
 lobbyData(g).ready[seat]=false;g.revision++;return true
}
function lobbyAction(g,role,m,now){
 const me=role===-1?0:role
 if(g.phase!=='lobby'||!Number.isInteger(me)||me<0||me>=g.teams.length||m.present?.[me]!==true)return 'Join the waiting lobby first.'
 const l=lobbyData(g)
 if(m.type==='lobbyReady'){
  if(m.name!==String(l.epoch)||![0,1].includes(m.amount))return 'Check the latest lobby settings.'
  if(l.ready[me]!==!!m.amount){l.ready[me]=!!m.amount;g.revision++}
  return
 }
 return roomChatAction(g,role,m,now)
}
function roomChatAction(g,role,m,now){
 const me=partySeat(role)
 if(!g.lobbyEnabled||g.solo||me<0||me>=g.teams.length||m.present?.[me]!==true)return 'Join as a connected manager to chat.'
 const l=lobbyData(g)
 if(m.amount!==l.epoch)return 'This room has changed.'
 const value=typeof m.name==='string'?m.name.trim().replace(/\s+/g,' '):''
 if(!value||value.length>180||/[\x00-\x1f\x7f]/.test(value))return 'Enter a message of 1–180 characters.'
 const reaction=m.type==='roomReact'||m.type==='lobbyReact'
 if(reaction&&!roomEmojiKeys.includes(value)&&!(m.type==='lobbyReact'&&['⚽','🔥','👏','😂','👀','💪'].includes(value)))return 'Choose a football reaction.'
 if(l.lastChat[me]&&now-l.lastChat[me]<900)return 'Wait a moment before sending another message.'
 l.lastChat[me]=now||1
 l.messages.push({id:++l.seq,seat:me,name:g.teams[me],text:value,reaction,at:now})
 l.messages=l.messages.slice(-50)
}
// Multiplayer knowledge game and lobby shootout. All private moves stay in the
// authoritative game state until everyone involved has locked their answer.
const worldCupCareer=[
 ['Miroslav Klose',16,24],['Ronaldo Nazário',15,19],['Gerd Müller',14,13],['Just Fontaine',13,6],['Lionel Messi',13,26],['Pelé',12,14],['Sándor Kocsis',11,5],['Jürgen Klinsmann',11,17],['Helmut Rahn',10,10],['Gabriel Batistuta',10,12],['Gary Lineker',10,12],['Teófilo Cubillas',10,13],['Thomas Müller',10,19],['Grzegorz Lato',10,20]
]
// FIFA's Qatar 2022 final tournament scoring table (not qualifiers or shootouts).
const qatarScorers=[['Kylian Mbappé',8],['Lionel Messi',7],['Olivier Giroud',4],['Julián Álvarez',4],['Gonçalo Ramos',3],['Richarlison',3],['Harry Kane',2]]
// Fixed historical snapshots and completed seasons. Sources are listed in README.
const quizCategories=[
 ['international','World Cup career goals','goals','men · through 2022',worldCupCareer,1],
 ['international','World Cup career appearances','appearances','men · through 2022',worldCupCareer,2],
 ['international','World Cup 2022 goals','goals','Qatar 2022',qatarScorers,1],
 ['career','Premier League career goals','goals','Premier League · retired / departed players',[['Alan Shearer',260],['Harry Kane',213],['Wayne Rooney',208],['Andrew Cole',187],['Sergio Agüero',184],['Frank Lampard',177],['Thierry Henry',175],['Robbie Fowler',163],['Jermain Defoe',162]]],
 ['career','Premier League career assists','assists','Premier League · retired / departed players',[['Ryan Giggs',162],['Kevin De Bruyne',119],['Cesc Fàbregas',111],['Wayne Rooney',103],['Frank Lampard',102],['Dennis Bergkamp',94],['David Silva',93],['Steven Gerrard',92],['David Beckham',80],['Thierry Henry',74]]],
 ['career','Premier League career appearances','appearances','Premier League · retired players',[['Gareth Barry',653],['Ryan Giggs',632],['Frank Lampard',609],['David James',572],['Gary Speed',535],['Emile Heskey',516],['Mark Schwarzer',514],['Jamie Carragher',508],['Phil Neville',505]]],
 ['england','Premier League goals','goals','2023/24 season',[['Erling Haaland',27],['Cole Palmer',22],['Alexander Isak',21],['Phil Foden',19],['Ollie Watkins',19],['Dominic Solanke',19],['Mohamed Salah',18],['Son Heung-min',17],['Bukayo Saka',16],['Jarrod Bowen',16]]],
 ['england','Premier League assists','assists','2023/24 season',[['Ollie Watkins',13],['Cole Palmer',11],['Kevin De Bruyne',10],['Morgan Gibbs-White',10],['Anthony Gordon',10],['Pascal Groß',10],['Mohamed Salah',10],['Kieran Trippier',10],['Martin Ødegaard',10]]],
 ['germany','Bundesliga goals','goals','2023/24 season',[['Harry Kane',36],['Serhou Guirassy',28],['Loïs Openda',24],['Deniz Undav',18],['Maximilian Beier',16],['Andrej Kramarić',15],['Ermedin Demirović',15],['Victor Boniface',14],['Benjamin Šeško',14],['Donyell Malen',13]]],
 ['germany','Bundesliga shots','shots','2023/24 season',[['Harry Kane',145],['Loïs Openda',118],['Deniz Undav',103],['Serhou Guirassy',89],['Victor Boniface',83]]],
 ['spain','La Liga goals','goals','2023/24 season',[['Artem Dovbyk',24],['Alexander Sørloth',23],['Jude Bellingham',19],['Robert Lewandowski',19],['Ante Budimir',17],['Antoine Griezmann',16],['Borja Mayoral',15],['Vinícius Júnior',15],['Gorka Guruzeta',14],['Hugo Duro',13]]],
 ['continental','Champions League career goals','goals','UEFA Champions League · excluding qualifying',[['Cristiano Ronaldo',140],['Lionel Messi',129],['Karim Benzema',90],['Raúl',71],['Ruud van Nistelrooy',56],['Thierry Henry',50],['Zlatan Ibrahimović',48],['Andriy Shevchenko',48],['Filippo Inzaghi',46],['Didier Drogba',44],['Alessandro Del Piero',42]]],
 ['continental','Champions League career appearances','appearances','UEFA Champions League · excluding qualifying',[['Cristiano Ronaldo',183],['Iker Casillas',177],['Lionel Messi',163],['Thomas Müller',163],['Karim Benzema',152],['Toni Kroos',151],['Xavi',151],['Raúl',142],['Sergio Ramos',142],['Ryan Giggs',141],['Andrés Iniesta',130],['Sergio Busquets',129],['Gerard Piqué',128],['Clarence Seedorf',125],['Gianluigi Buffon',124],['Paul Scholes',124]]],
 ['continental','Champions League goals','goals','2023/24 season',[['Harry Kane',8],['Kylian Mbappé',8],['Antoine Griezmann',6],['Erling Haaland',6],['Vinícius Júnior',6],['Julián Álvarez',5],['Phil Foden',5],['Galeno',5],['Rasmus Højlund',5],['Álvaro Morata',5],['Rodrygo',5],['Joselu',5]]],
 ['clubs','European Cup / Champions League titles','titles','through 2023/24',[['Real Madrid',15],['AC Milan',7],['Liverpool',6],['Bayern Munich',6],['Barcelona',5],['Ajax',4],['Inter Milan',3],['Manchester United',3],['Chelsea',2],['Juventus',2],['Benfica',2],['Nottingham Forest',2],['Porto',2],['Borussia Dortmund',1],['Celtic',1],['Marseille',1],['Manchester City',1]]],
 ['clubs','European Cup / Champions League finals','finals','through 2023/24',[['Real Madrid',18],['AC Milan',11],['Liverpool',10],['Bayern Munich',11],['Barcelona',8],['Ajax',6],['Inter Milan',6],['Manchester United',5],['Chelsea',3],['Juventus',9],['Benfica',7],['Nottingham Forest',2],['Porto',2],['Borussia Dortmund',3],['Celtic',2],['Marseille',2],['Manchester City',2]]],
 ['clubs','UEFA Cup / Europa League titles','titles','through 2023/24',[['Sevilla',7],['Inter Milan',3],['Liverpool',3],['Juventus',3],['Atlético Madrid',3],['Real Madrid',2],['Parma',2],['Porto',2],['Chelsea',2],['Eintracht Frankfurt',2],['Feyenoord',2],['Tottenham',2],['Ajax',1],['Manchester United',1],['PSV',1],['Napoli',1],['Bayern Munich',1],['Villarreal',1],['Atalanta',1]]],
 ['clubs','Bundesliga final table points','points','2023/24 season',[['Bayer Leverkusen',90],['Stuttgart',73],['Bayern Munich',72],['RB Leipzig',65],['Borussia Dortmund',63],['Eintracht Frankfurt',47],['Hoffenheim',46],['Werder Bremen',42],['Freiburg',42],['Augsburg',39],['Wolfsburg',37],['Mainz',35],['Union Berlin',33],['Cologne',27],['Darmstadt',17]]],
 ['clubs','Premier League final table points','points','2023/24 season',[['Manchester City',91],['Arsenal',89],['Liverpool',82],['Aston Villa',68],['Tottenham',66]]],
 ['awards','Men’s Ballon d’Or wins','awards','through 2024',[['Lionel Messi',8],['Cristiano Ronaldo',5],['Johan Cruyff',3],['Michel Platini',3],['Marco van Basten',3],['Franz Beckenbauer',2],['Ronaldo Nazário',2],['Alfredo Di Stéfano',2],['Kevin Keegan',2],['Karl-Heinz Rummenigge',2],['Zinedine Zidane',1],['Ronaldinho',1],['Kaká',1],['Fabio Cannavaro',1],['Karim Benzema',1],['Luka Modrić',1],['Rivaldo',1]]],
 ['keepers','Premier League Golden Glove clean sheets','clean sheets','in the season shown',[['Petr Čech · 2004/05',24],['Pepe Reina · 2005/06',20],['Edwin van der Sar · 2008/09',21],['Joe Hart · 2014/15',14],['Thibaut Courtois · 2016/17',16],['David de Gea · 2017/18',18],['Alisson · 2018/19',21],['Ederson · 2020/21',19],['David Raya · 2024/25',13]]],
 // Season-specific historical snapshots. See QUIZ_SOURCES.md for provenance.
 ['italy','Serie A goals','goals','2023/24 season',[['Lautaro Martínez',24],['Dušan Vlahović',16],['Olivier Giroud',15],['Victor Osimhen',15],['Albert Guðmundsson',14],['Paulo Dybala',13]]],
 ['italy','Serie A goals','goals','2022/23 season',[['Victor Osimhen',26],['Lautaro Martínez',21],['Boulaye Dia',16],['Rafael Leão',15],['Ademola Lookman',13]]],
 ['italy','Serie A goals','goals','2024/25 season',[['Mateo Retegui',25],['Moise Kean',19],['Ademola Lookman',15],['Riccardo Orsolini',15],['Romelu Lukaku',14]]],
 ['france','Ligue 1 goals','goals','2023/24 season',[['Kylian Mbappé',27],['Jonathan David',19],['Alexandre Lacazette',19],['Pierre-Emerick Aubameyang',17],['Wissam Ben Yedder',16],['Thijs Dallinga',14]]],
 ['france','Ligue 1 goals','goals','2024/25 season',[['Ousmane Dembélé',21],['Mason Greenwood',21],['Arnaud Kalimuendo',17],['Jonathan David',16]]],
 ['assists','Serie A assists','assists','2023/24 season',[['Paulo Dybala',9],['Rafael Leão',9],['Olivier Giroud',8],['Dušan Vlahović',4],['Albert Guðmundsson',4],['Lautaro Martínez',3],['Victor Osimhen',3]]],
 ['assists','Serie A assists','assists','2024/25 season',[['Romelu Lukaku',10],['Mateo Retegui',8],['Ademola Lookman',5],['Riccardo Orsolini',4],['Moise Kean',3]]],
 ['assists','Ligue 1 assists','assists','2023/24 season',[['Ousmane Dembélé',8],['Pierre-Emerick Aubameyang',8],['Romain Del Castillo',8],['Angel Gomes',8],['Kylian Mbappé',7],['Téji Savanier',6],['Jonathan David',4],['Alexandre Lacazette',2]]],
 ['keepers','Serie A goalkeeper clean sheets','clean sheets','2023/24 season',[['Yann Sommer',19],['Vanja Milinković-Savić',18],['Łukasz Skorupski',13],['Michele Di Gregorio',12],['Mike Maignan',10],['Ivan Provedel',9],['Pietro Terracciano',8],['Guillermo Ochoa',1]]],
 ['discipline','Premier League yellow cards','yellow cards','2023/24 season · AS match data',[['João Palhinha',13],['Douglas Luiz',12],['Edson Álvarez',11],['James Tarkowski',11],['Kai Havertz',11],['Moisés Caicedo',11],['Marc Cucurella',10],['Anthony Gordon',10],['Nicolas Jackson',10],['Lucas Paquetá',10],['Darwin Núñez',9],['Pape Matar Sarr',9]]],
 ['transfers','Reported transfer fee','€M','Reuters Aug 2023 · reported fee, rounded € millions',[['Neymar → PSG (2017)',222],['Kylian Mbappé → PSG (2018)',180],['Philippe Coutinho → Barcelona (2018)',145],['João Félix → Atlético (2019)',126],['Enzo Fernández → Chelsea (2023)',121],['Antoine Griezmann → Barcelona (2019)',120],['Jack Grealish → Man City (2021)',117],['Romelu Lukaku → Chelsea (2021)',115],['Cristiano Ronaldo → Juventus (2018)',112],['Paul Pogba → Man United (2016)',110],['Ousmane Dembélé → Barcelona (2017)',105],['Jude Bellingham → Real Madrid (2023)',103],['Gareth Bale → Real Madrid (2013)',100]]],
 ['clubs','Italian top-flight league titles','titles','through 2023/24 · includes pre-Serie A championships',[['Juventus',36],['Inter Milan',20],['AC Milan',19],['Genoa',9],['Bologna',7],['Torino',7],['Pro Vercelli',7],['Napoli',3],['AS Roma',3],['Lazio',2],['Fiorentina',2]]],
 ['clubs','French top-flight league titles','titles','through 2023/24',[['Paris Saint-Germain',12],['Saint-Étienne',10],['Marseille',9],['Monaco',8],['Nantes',8],['Lyon',7],['Bordeaux',6],['Reims',6],['Lille',4]]]

]
const QUIZ_REGULAR_ROUNDS=10,QUIZ_TIE_LIMIT=8
function quizPairs([group,label,metric,context,rows,k=1]){
 const pairs=[]
 for(const a of rows)for(const b of rows)if(a!==b&&a[k]!==b[k])pairs.push({group,label,metric,context,a:a[0],b:b[0],known:a[k],answer:b[k]})
 return pairs
}
function quizPairKey(q){return JSON.stringify([q.label,q.context,...[q.a,q.b].sort()])}
function makeQuestions(){
 const chosen=[]
 // Guarantee broad coverage every game, with two rotating groups.
 const groups=['international','italy','france','assists','keepers','discipline','transfers','clubs',shuffled(['continental','awards'])[0],shuffled(['england','germany','spain','career'])[0]]
 for(const group of groups)chosen.push(shuffled(quizCategories.filter(c=>c[0]===group))[0])
 const used=new Set()
 return shuffled(chosen).map(category=>{
  const pairs=quizPairs(category),fresh=pairs.filter(p=>!used.has(p.a)&&!used.has(p.b)),q=shuffled(fresh.length?fresh:pairs)[0]
  used.add(q.a);used.add(q.b);return q
 })
}
function makeTieQuestion(q){
 const used=new Set(q.questions.map(quizPairKey))
 const previous=q.questions.at(-1)
 const options=shuffled(quizCategories).flatMap(quizPairs).filter(p=>!used.has(quizPairKey(p)))
 // Prefer a different category and fresh names; never repeat a comparison in either direction.
 return shuffled(options.filter(p=>p.label!==previous.label&&![previous.a,previous.b].some(n=>n===p.a||n===p.b)))[0]||shuffled(options)[0]||null
}
function quizEligible(g){return g.quiz.round>=QUIZ_REGULAR_ROUNDS?(g.quiz.contenders||[]):g.teams.map((_,i)=>i)}
function partyId(g){g.partySerial=(g.partySerial||0)+1;return g.partySerial}
function partySeat(role){return role===-1?0:Number.isInteger(role)&&role>0?role:-1}
function partyPresent(g,m,i){return Number.isInteger(i)&&i>=0&&i<g.teams.length&&m.present?.[i]===true}
function shootoutView(g){
 const d=g.shootout;if(!d)return null
 return {id:d.id,seats:d.seats,phase:d.phase,kick:d.kick,scores:d.scores.slice(),locked:d.choices.map(x=>x!==null),last:d.last?{...d.last}:null}
}
function cancelShootout(g,seat){
 if(g.shootout?.seats.includes(seat)){g.shootout=null;g.revision++}
}
function shootoutAction(g,role,m){
 if(g.phase!=='lobby')return 'Shootouts are only available in the lobby.'
 const me=partySeat(role),d=g.shootout
 if(me<0||me>=g.teams.length||!Number.isInteger(me))return 'Invalid manager.'
 if(m.type!=='shootPick'&&m.rev!==g.revision)return 'The lobby changed. Try again.'
 if(m.type==='shootInvite'){
  if(d&&d.phase!=='finished')return 'A shootout is already in progress.'
  if(me===m.seat||!partyPresent(g,m,me)||!partyPresent(g,m,m.seat))return 'Choose another connected manager.'
  g.shootout={id:partyId(g),seats:[me,m.seat],phase:'invite',kick:0,scores:[0,0],choices:[null,null],last:null}
 }else{
  if(!d)return 'No shootout is open.'
  const i=d.seats.indexOf(me)
  if(m.type==='shootCancel'){
   if(i<0&&!roomHost(g,role))return 'Only the participants or host can close the shootout.'
   g.shootout=null
  }else if(m.type==='shootAccept'){
   if(i!==1||d.phase!=='invite'||!d.seats.every(s=>partyPresent(g,m,s)))return 'Only the invited manager can accept while both players are connected.'
   d.phase='pick'
  }else if(m.type==='shootPick'){
   if(i<0||d.phase!=='pick'||m.name!==d.id+':'+d.kick||d.choices[i]!==null||![0,1,2].includes(m.amount))return 'This kick is not available.'
   d.choices[i]=m.amount
   if(d.choices.every(x=>x!==null)){
    const shooter=d.kick%2,shot=d.choices[shooter],dive=d.choices[1-shooter],goal=shot!==dive
    if(goal)d.scores[shooter]++
    d.last={shot,dive,goal,shooter};d.phase=d.kick===9?'finished':'reveal'
   }
  }else if(m.type==='shootNext'){
   if(i<0||d.phase!=='reveal'||m.name!==d.id+':'+d.kick)return 'Wait for the players.'
   d.kick++;d.choices=[null,null];d.last=null;d.phase='pick'
  }else return 'Unknown shootout action.'
 }
 g.revision++
}
function createSoloQuiz(mode,now=Date.now(),options={}){
 if(!['higher-lower','career-journey'].includes(mode))return null
 const g={teams:['You'],solo:true,gameMode:mode,revision:0,budget:100,started:false,lobbyEnabled:false,linked:false,partySerial:Math.floor(Math.random()*1000000000),journeyTimer:normalizeJourneyTimer(options.journeyTimer),journeyRecent:cleanRecent(options.recentPlayers)}
 if(mode==='higher-lower')startQuiz(g,now);else startJourney(g,now)
 return g
}
function startQuiz(g,now){
 g.shootout=null;g.phase='quiz';g.started=true
 g.quiz={id:partyId(g),questions:makeQuestions(),round:0,phase:'guess',scores:g.teams.map(()=>0),guesses:g.teams.map(()=>null),deadline:now+20000,history:[],contenders:[],winners:null}
}
function revealQuiz(g){
 const q=g.quiz,p=q.questions[q.round],correct=p.answer>p.known?'higher':'lower',eligible=quizEligible(g),tie=q.round>=QUIZ_REGULAR_ROUNDS
 q.history=q.history||[]
 q.history.push({...p,round:q.round+1,tiebreak:tie,eligible:eligible.slice(),guesses:q.guesses.slice(),correct})
 if(tie){
  const right=eligible.filter(i=>q.guesses[i]===correct)
  // An all-wrong or all-correct round does not eliminate anyone.
  if(right.length&&right.length<eligible.length)q.contenders=right
 }else q.guesses.forEach((x,i)=>{if(x===correct)q.scores[i]++})
 if(!tie&&q.round===QUIZ_REGULAR_ROUNDS-1)q.contenders=g.teams.map((_,i)=>i).filter(i=>q.scores[i]===Math.max(...q.scores))
 let finished=false
 if(q.round>=QUIZ_REGULAR_ROUNDS-1){
  if(q.contenders.length===1||!g.quizSuddenDeath||g.solo||q.round>=QUIZ_REGULAR_ROUNDS+QUIZ_TIE_LIMIT-1)finished=true
  else {
   const next=makeTieQuestion(q)
   if(next)q.questions.push(next);else finished=true
  }
 }
 if(finished)q.winners=q.contenders.slice()
 q.phase=finished?'finished':'reveal';q.deadline=0
}
// Derive streaks from resolved regular rounds, never from locked or future guesses.
function quizStreaks(g){
 const history=g.quiz?.history||[]
 return g.teams.map((_,i)=>{
  let streak=0
  for(let n=history.length-1;n>=0;n--){
   const r=history[n]
   if(r.tiebreak)continue
   if(r.guesses[i]!==r.correct)break
   streak++
  }
  return streak
 })
}
function quizView(g){
 const q=g.quiz
 if(!q)return null
 const {label,metric,context,a,b,known,answer}=q.questions[q.round],tie=q.round>=QUIZ_REGULAR_ROUNDS
 const eligible=q.phase==='guess'?quizEligible(g):(q.history?.at(-1)?.round===q.round+1?q.history.at(-1).eligible:quizEligible(g))
 return {id:q.id,round:q.round+1,total:QUIZ_REGULAR_ROUNDS,phase:q.phase,scores:q.scores.slice(),streaks:quizStreaks(g),locked:q.guesses.map(x=>x!==null),eligible,deadline:q.deadline,label,metric,context,a,b,known,tiebreak:tie,tiebreakRound:tie?q.round-QUIZ_REGULAR_ROUNDS+1:0,tiebreakLimit:QUIZ_TIE_LIMIT,nextTiebreak:q.phase==='reveal'&&q.round>=QUIZ_REGULAR_ROUNDS-1,contenders:(q.contenders||[]).slice(),...(q.phase!=='guess'?{answer,guesses:q.guesses.slice(),correct:answer>known?'higher':'lower'}:{}),...(q.phase==='finished'?{history:(q.history||[]).map(x=>({...x,guesses:x.guesses.slice(),eligible:x.eligible.slice()})),winners:q.winners||g.teams.map((_,i)=>i).filter(i=>q.scores[i]===Math.max(...q.scores))}:{})}
}
function quizRoomView(g){
 return {...roomMeta(g),gameMode:'higher-lower',quizSuddenDeath:!!g.quizSuddenDeath,phase:g.phase,teams:g.teams.map((name,i)=>({name,score:g.quiz?.scores[i]||0})),duel:true,linked:g.linked,solo:!!g.solo,lobbyEnabled:!g.solo,rev:g.revision,budget:g.budget,started:g.started,serverNow:Date.now(),quiz:quizView(g),lobby:lobbyView(g),chat:roomChatView(g),shootout:g.phase==='lobby'?shootoutView(g):null}
}
function quizAction(g,role,m,now){
 const me=partySeat(role)
 if(!Number.isInteger(me)||me<0||me>=g.teams.length)return 'Invalid manager.'
 if(m.type!=='quizGuess'&&m.rev!==g.revision)return 'The room changed. Check the latest state.'
 if(m.type==='name'){
  if(g.phase!=='lobby'||m.seat!==me)return 'Change your own name in the lobby.'
  const n=String(m.name||'').trim().replace(/\s+/g,' ')
  if(!n||n.length>18||g.teams.some((x,i)=>i!==me&&x.toLowerCase()===n.toLowerCase()))return 'Choose a distinct name of 1–18 characters.'
  g.teams[me]=n
 }else if(m.type==='start'){
  if(!roomHost(g,role)||g.phase!=='lobby'||m.ready!==true)return 'Only the host can start when all managers have joined.'
  startQuiz(g,now)
 }else if(m.type==='quizGuess'){
  const q=g.quiz
  if(g.phase!=='quiz'||q.phase!=='guess'||now>=q.deadline||m.name!==q.id+':'+q.round||!quizEligible(g).includes(me)||q.guesses[me]!==null||![0,1].includes(m.amount))return 'This answer is no longer available.'
  q.guesses[me]=m.amount===1?'higher':'lower'
  if(quizEligible(g).every(i=>q.guesses[i]!==null))revealQuiz(g)
 }else if(m.type==='quizNext'){
  const q=g.quiz
  if(!roomHost(g,role)||g.phase!=='quiz'||q.phase!=='reveal')return 'Only the host can advance the revealed round.'
  q.round++;q.phase='guess';q.guesses=g.teams.map(()=>null);q.deadline=now+20000
 }else if(m.type==='reset'){
  if(!roomHost(g,role))return 'Only the host can restart.'
  g.restartVotes=g.teams.map(()=>false)
  if(g.solo)startQuiz(g,now);else{g.phase='lobby';g.started=false;g.quiz=null;g.shootout=null;resetLobbyRound(g)}
 }else return 'This action is not part of Higher or Lower.'
 g.revision++
}
function quizClock(g,now){
 if(g.phase!=='quiz'||g.quiz.phase!=='guess'||now<g.quiz.deadline)return false
 revealQuiz(g);g.revision++;return true
}

// Career Journey: the host is authoritative about the clock and first correct
// submission. All guesses, future clues and answers are private until reveal.
function journeyKey(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')}
// Adjacent transposed characters count as one edit, as do insertion, deletion
// and substitution. Very short aliases (e.g. R9/RVP) require exact matches.
function journeyDistance(a,b){
 if(Math.abs(a.length-b.length)>2)return 3
 const d=Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)])
 for(let j=0;j<=b.length;j++)d[0][j]=j
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]))
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)
 }
 return d[a.length][b.length]
}
function journeyMatches(p,input){
 const guess=journeyKey(input),targets=[p.name,...p.aliases].map(journeyKey)
 if(!guess)return false
 if(targets.includes(guess))return true
 const limit=n=>n.length<=3?0:n.length<=5?1:2
 const distances=targets.map(n=>({distance:journeyDistance(guess,n),limit:limit(n)}))
 const best=Math.min(...distances.filter(x=>x.distance<=x.limit).map(x=>x.distance))
 if(!Number.isFinite(best))return false
 // Do not autocorrect a different known footballer into the answer, or
 // award a genuinely ambiguous guess that is as close to another player.
 return !journeys.some(([name,,,,aliases])=>journeyKey(name)!==journeyKey(p.name)&&[name,...aliases.split('|')].some(n=>{
  const k=journeyKey(n),d=journeyDistance(guess,k)
  return d<=best&&d<=limit(k)
 }))
}
function journeyQuestions(recent=[]){
 const list=journeys.map(([name,nation,position,clubs,aliases])=>({name,nation,position,clubs:clubs.split('|'),aliases:aliases.split('|')}))
 const rank=new Map(cleanRecent(recent).map((id,i)=>[id,i+1]))
 // Preserve the 7 long, 3 short structure while targeting a 5/5 generation mix
 // and preferring players not revealed in recent games. No duplicate questions.
 const choose=(group,n,modernTarget)=>{
  const ordered=shuffled(group).sort((a,b)=>(rank.get(playerHistoryId(a.name))||0)-(rank.get(playerHistoryId(b.name))||0))
  const modern=ordered.filter(p=>journeyModern.has(p.name)),classic=ordered.filter(p=>!journeyModern.has(p.name))
  const pick=modern.slice(0,modernTarget).concat(classic.slice(0,n-modernTarget))
  if(pick.length<n)pick.push(...ordered.filter(p=>!pick.includes(p)).slice(0,n-pick.length))
  return shuffled(pick)
 }
 const longModern=Math.random()<.5?3:4
 return choose(list.filter(p=>p.clubs.length>=4),7,longModern).concat(choose(list.filter(p=>p.clubs.length<=3),3,5-longModern))
}
const JOURNEY_STEP=6500,JOURNEY_LAST=12000
function journeyDurations(g,p){
 const extra=p.clubs.length<=3&&!!journeyHardHints[p.name],count=p.clubs.length+Number(extra)
 const timer=normalizeJourneyTimer(g.journeyTimer)
 if(!timer)return Array.from({length:count},(_,i)=>i===count-1?(extra?JOURNEY_LAST-JOURNEY_STEP:JOURNEY_LAST):JOURNEY_STEP)
 // Fixed time per question, not per club. All clues get a share of the
 // selected duration and the final complete clue receives a double window.
 const step=Math.floor(timer*1000/(count+1))
 return Array.from({length:count},(_,i)=>i===count-1?timer*1000-step*(count-1):step)
}
function journeyStageDuration(g,j){
 const p=j.questions[j.round],durations=journeyDurations(g,p)
 return durations[j.hintShown?p.clubs.length:j.shown-1]
}
function journeyRound(g,now){
 const j=g.journey
 j.phase='guess';j.shown=1;j.hintShown=false;j.winner=null;j.lastAttempts=g.teams.map(()=>0);j.wrong=g.teams.map(()=>0)
 j.deadline=now+journeyStageDuration(g,j)
 j.roundDeadline=now+journeyDurations(g,j.questions[j.round]).reduce((a,b)=>a+b,0)
 // Mark only the current question, never future unrevealed questions.
 g.journeyRecent=mergeRecent(g.journeyRecent,[playerHistoryId(j.questions[j.round].name)])
}
function startJourney(g,now){
 g.phase='journey';g.started=true;g.shootout=null
 g.journey={id:partyId(g),questions:journeyQuestions(g.journeyRecent),round:0,scores:g.teams.map(()=>0),history:[]}
 journeyRound(g,now)
}
function endJourneyRound(g,winner=null){
 const j=g.journey;j.winner=winner;j.deadline=0
 j.history??=[];if(!j.history.some(r=>r.round===j.round+1))j.history.push({round:j.round+1,winner})
 if(winner!==null)j.scores[winner]++
 j.phase=j.round===j.questions.length-1?'finished':'reveal'
}
function journeyClock(g,now){
 const j=g.journey
 if(g.phase!=='journey'||!j||j.phase!=='guess'||now<j.deadline)return false
 const p=j.questions[j.round]
 while(j.phase==='guess'&&now>=j.deadline){
  if(j.shown<p.clubs.length){j.shown++;j.deadline+=journeyStageDuration(g,j)}
  else if(!j.hintShown&&p.clubs.length<=3&&journeyHardHints[p.name]){j.hintShown=true;j.deadline+=journeyStageDuration(g,j)}
  else endJourneyRound(g)
 }
 g.revision++;return true
}
function journeyRoomView(g,role){
 const j=g.journey,me=partySeat(role),p=j?.questions[j.round],live=j?.phase==='guess'
 return {...roomMeta(g),gameMode:'career-journey',journeyTimer:normalizeJourneyTimer(g.journeyTimer),phase:g.phase,teams:g.teams.map((name,i)=>({name,score:j?.scores[i]||0})),duel:true,linked:g.linked,solo:!!g.solo,lobbyEnabled:!g.solo,rev:g.revision,budget:g.budget,started:g.started,serverNow:Date.now(),lobby:lobbyView(g),chat:roomChatView(g),shootout:g.phase==='lobby'?shootoutView(g):null,journey:j?{id:j.id,round:j.round+1,total:j.questions.length,phase:j.phase,scores:j.scores.slice(),shown:j.shown,clubCount:p.clubs.length,clubs:live?p.clubs.slice(0,j.shown):p.clubs.slice(),nation:p.nation,position:p.position,hardHint:!live||j.hintShown?journeyHardHints[p.name]||null:null,finalCluePending:p.clubs.length<=3&&j.shown===p.clubs.length&&!j.hintShown&&!!journeyHardHints[p.name],deadline:j.deadline,duration:journeyStageDuration(g,j),roundDeadline:j.roundDeadline||null,wrong:j.wrong[me]||0,retryAt:j.lastAttempts[me]?j.lastAttempts[me]+1800:0,...(!live?{answer:p.name,winner:j.winner}:{}),...(j.phase==='finished'?{history:(j.history||[]).map(r=>({...r}))}:{})}:null}
}
function journeyAction(g,role,m,now){
 const me=partySeat(role),j=g.journey
 if(me<0||me>=g.teams.length)return 'Invalid manager.'
 if(m.type!=='journeyGuess'&&m.rev!==g.revision)return 'The room changed. Check the latest state.'
 if(m.type==='name'){
  if(g.phase!=='lobby'||m.seat!==me)return 'Change your own name in the lobby.'
  const n=String(m.name||'').trim().replace(/\s+/g,' ')
  if(!n||n.length>18||g.teams.some((x,i)=>i!==me&&x.toLowerCase()===n.toLowerCase()))return 'Choose a distinct name of 1–18 characters.'
  g.teams[me]=n
 }else if(m.type==='start'){
  if(!roomHost(g,role)||g.phase!=='lobby'||m.ready!==true)return 'Only the host can start when everyone joins.'
  startJourney(g,now)
 }else if(m.type==='journeyGuess'){
  if(g.phase!=='journey'||!j||j.phase!=='guess'||m.amount!==j.id+':'+j.round||now>=j.deadline)return 'This round is no longer open.'
  if(typeof m.name!=='string'||m.name.length>80||!journeyKey(m.name))return 'Enter a player name.'
  if(j.lastAttempts[me]&&now-j.lastAttempts[me]<1800)return 'Wait a moment before guessing again.'
  const p=j.questions[j.round]
  if(journeyMatches(p,m.name)){endJourneyRound(g,me)}
  else{j.lastAttempts[me]=now||1;j.wrong[me]++}
 }else if(m.type==='journeyNext'){
  if(!roomHost(g,role)||g.phase!=='journey'||j?.phase!=='reveal')return 'Only the host can advance a completed round.'
  j.round++;journeyRound(g,now)
 }else if(m.type==='reset'){
  if(!roomHost(g,role))return 'Only the host can restart.'
  g.restartVotes=g.teams.map(()=>false)
  if(g.solo)startJourney(g,now);else{g.phase='lobby';g.started=false;g.journey=null;g.shootout=null;resetLobbyRound(g)}
 }else return 'This action is not part of Career Journey.'
 g.revision++
}
