/* Paradise Global Trading Co. Ltd — site script (forms + chat assistant) */
var WA_NUMBER = "256771654066";
var EMAIL = "paradizeglobal@gmail.com";
var PHONES = "+256 771 654 066 / +256 703 518 793";

/* ---------- helpers ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function waLink(text){return 'https://wa.me/'+WA_NUMBER+(text?'?text='+encodeURIComponent(text):'');}
function hasWord(text,words){
  for(var i=0;i<words.length;i++){
    var w=words[i].replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+');
    if(new RegExp("(^|[^a-z'])"+w+"($|[^a-z'])",'i').test(text)) return true;
  }
  return false;
}

/* ---------- sending to Netlify Forms ----------
   Netlify only accepts forms that exist in the published HTML (see the hidden
   forms "quote-request" and "chat-lead" in index.html). */
function sendLead(formName,fields){
  var body=new URLSearchParams();body.append('form-name',formName);
  for(var k in fields){if(Object.prototype.hasOwnProperty.call(fields,k)) body.append(k,fields[k]==null?'':String(fields[k]));}
  if(location.protocol==='file:') return Promise.reject(new Error('the page was opened from a file, not from the website'));
  return fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body.toString()})
    .then(function(r){
      if(r.ok) return r;
      var why=r.status===404?'Netlify form not found (turn on Form detection in Netlify and upload again)':'Netlify replied '+r.status;
      throw new Error(why);
    });
}
function friendlyReason(err){
  var m=(err&&err.message)||'unknown';
  if(/failed to fetch|networkerror|load failed/i.test(m)) return 'no internet connection';
  return m;
}

/* ---------- mobile menu ---------- */
function toggleMenu(){
  var nav=document.getElementById('mainNav');var btn=document.getElementById('menuBtn');
  var open=nav.classList.toggle('open');
  if(btn){btn.setAttribute('aria-expanded',open?'true':'false');btn.setAttribute('aria-label',open?'Close menu':'Open menu');}
}

/* ---------- quote form on the page ---------- */
function labelFor(el){
  var l=el.id&&document.querySelector('label[for="'+el.id+'"]');
  var t=l?l.textContent:el.name;
  return t.replace(/\*/g,'').replace(/\(.*?\)/g,'').trim();
}
function handleLeadForm(e){
  e.preventDefault();
  var form=e.target;var kind=form.getAttribute('data-kind')||'Quote Request';
  var status=form.querySelector('.formStatus');var btn=form.querySelector('button[type=submit]');
  if(form['bot-field']&&form['bot-field'].value) return;
  var fields={},lines=[kind.toUpperCase()+' - Paradise Website'];
  var els=form.querySelectorAll('input[name],select[name],textarea[name]');
  for(var i=0;i<els.length;i++){
    var el=els[i];if(el.name==='bot-field'||el.name==='form-name'||el.name==='subject') continue;
    var v=(el.value||'').trim();fields[el.name]=v;if(v) lines.push(labelFor(el)+': '+v);
  }
  var name=fields.name||'Website visitor';
  fields.subject=kind+' - '+name+(fields.product?' - '+fields.product:'');
  var text=lines.join('\n');
  var wantsArtwork=form.getAttribute('data-artwork')==='1';
  var waText=text+(wantsArtwork?'\n\n(I will attach my artwork / logo here.)':'');
  if(btn){btn.disabled=true;btn.setAttribute('data-label',btn.innerHTML);btn.innerHTML='Sending…';}
  status.className='formStatus';status.innerHTML='Sending…';
  sendLead(form.getAttribute('name')||'quote-request',fields).then(function(){
    status.className='formStatus ok';
    status.innerHTML='✅ <b>Thank you, '+esc(name)+'!</b> We have received your request and will reply within 24 hours.'+
      (wantsArtwork?'<br><br><b>Next: send your artwork / logo</b> on WhatsApp (tap below and attach the file) or by email to '+EMAIL+'.':'')+
      '<br><a class="btn btn-wa" href="'+waLink(waText)+'" target="_blank" rel="noopener">💬 Send on WhatsApp</a>';
    form.reset();
  }).catch(function(err){
    status.className='formStatus err';
    status.innerHTML='⚠️ We could not send the form just now. Please send it on WhatsApp instead — your details are already filled in:'+
      '<br><a class="btn btn-wa" href="'+waLink(waText)+'" target="_blank" rel="noopener">💬 Send on WhatsApp</a>'+
      '<br><span class="small">Or email '+EMAIL+' / call '+PHONES+'.</span><br><span class="small">Technical detail: '+esc(friendlyReason(err))+'</span>';
  }).then(function(){if(btn){btn.disabled=false;btn.innerHTML=btn.getAttribute('data-label');}status.focus();});
}
function initForms(){
  var forms=document.querySelectorAll('form.leadForm');
  for(var i=0;i<forms.length;i++){forms[i].addEventListener('submit',handleLeadForm);}
  var d=document.querySelectorAll('input[type=date]');var today=new Date().toISOString().slice(0,10);
  for(var j=0;j<d.length;j++){d[j].min=today;}
}

/* =====================================================================
   CHAT ASSISTANT
   - understands "30 A5 flyers by Friday" in one message
   - only asks for what is missing, checks name and phone
   - shows a summary and sends only after the customer confirms
   - tells the truth if sending failed, and offers WhatsApp
   ===================================================================== */
var chat={lang:'en',step:'idle',lead:null,editing:false,log:[],sent:false,idleTimer:null};

var T={
  en:{
    hello:'Hi! 👋 I\'m the Paradise assistant. I can get you a <b>free quote in under a minute</b>, or answer your questions.',
    askNeed:'What would you like us to make? Add the quantity if you know it.<br><span class="small">e.g. "30 A5 flyers", "50 T-shirts with logo", "2 pull-up banners"</span>',
    gotNeed:function(s){return 'Got it: <b>'+s+'</b>. ';},
    askQty:'How many do you need?',
    askDeadline:'When do you need it?',
    askName:'What name should we use for this order?',
    nameLooksLikeOrder:'That looks like order details, so I\'ve added it to your order. 🙂 What is <b>your name</b>?',
    askPhone:function(n){return 'Thanks, '+n+'! What is your <b>phone / WhatsApp number</b>? We\'ll send your quote there.';},
    badPhone:'Hmm, that doesn\'t look like a full phone number. Please type it like <b>0771 654 066</b>.',
    confirm:'Please check your request:',
    confirmQ:'Is this correct?',
    whichChange:'What would you like to change?',
    sending:'Sending…',
    sent:function(n,p){return '✅ <b>Sent!</b> Thank you, '+n+'. Our team will contact you on <b>'+p+'</b> with your quote, within 24 hours.<br><br>Have a logo or design? Send it on WhatsApp:';},
    sendFail:'⚠️ I couldn\'t send it automatically. Please tap below — your details are already written in the WhatsApp message:',
    sendWA:'💬 Send on WhatsApp',
    cancelled:'No problem — I\'ve cancelled that. What else can I help with?',
    notUnderstood:'Sorry, I didn\'t understand that. 🙏 Choose an option below, or ask about prices, delivery, location or our services.',
    labels:{need:'Item',qty:'Quantity',deadline:'Needed by',name:'Name',phone:'Phone'},
    chips:{quote:'🛒 Get a quote',prices:'💰 Prices',services:'🖨️ Services',delivery:'🚚 Delivery',location:'📍 Location',human:'👤 Talk to a person',lang:'🇺🇬 Luganda',
      yes:'✅ Yes, send it',change:'✏️ Change something',cancel:'✖ Cancel',notSure:'Not sure yet',today:'Today',tomorrow:'Tomorrow',thisWeek:'This week',nextWeek:'Next week',noRush:'No rush',
      tshirts:'T-shirts',flyers:'Flyers',banners:'Banners',cards:'Business cards',stickers:'Stickers / labels',books:'Books / booklets',other:'Something else'}
  },
  lg:{
    hello:'Oli otya! 👋 Nze Paradise assistant. Nsobola okukufunira <b>quote ku bwereere mu dakiika emu</b>, oba okuddamu ebibuuzo byo.',
    askNeed:'Oyagala tukukolere ki? Wandiika ne bimeka bw\'oba obimanyi.<br><span class="small">e.g. "flyers 30 A5", "T-shirt 50 ne logo", "banner 2"</span>',
    gotNeed:function(s){return 'Kale: <b>'+s+'</b>. ';},
    askQty:'Obyetaaga bimeka?',
    askDeadline:'Obyetaaga ddi?',
    askName:'Erinnya lyo ggwe ani?',
    nameLooksLikeOrder:'Ekyo kirabika bye bikwata ku order, mbiteeseeko. 🙂 <b>Erinnya lyo</b> ggwe ani?',
    askPhone:function(n){return 'Webale, '+n+'! <b>Namba yo eya ssimu / WhatsApp</b> y\'eriwa? Tujja kukuweereza quote yo.';},
    badPhone:'Namba eyo tewedde. Giwandiike bw\'eti: <b>0771 654 066</b>.',
    confirm:'Kebera by\'otusabye:',
    confirmQ:'Bituufu?',
    whichChange:'Kiki ky\'oyagala okukyusa?',
    sending:'Tukiweereza…',
    sent:function(n,p){return '✅ <b>Kiweerezeddwa!</b> Webale nnyo, '+n+'. Team yaffe ejja kukukubira ku <b>'+p+'</b> n\'ebisale, mu ssaawa 24.<br><br>Olina logo oba dizayini? Giweereze ku WhatsApp:';},
    sendFail:'⚠️ Sisobodde kukiweereza. Nyiga wansi — ebikukwatako biri dda mu bubaka bwa WhatsApp:',
    sendWA:'💬 Weereza ku WhatsApp',
    cancelled:'Kale, nkisazeemu. Kiki ekirala kye nnyinza okukuyamba?',
    notUnderstood:'Nsonyiwa, ekyo sikitegedde. 🙏 Londa wansi, oba buuza ku bisale, okutuusa, ekifo oba by\'otukola.',
    labels:{need:'Ekintu',qty:'Bimeka',deadline:'Ddi',name:'Erinnya',phone:'Ssimu'},
    chips:{quote:'🛒 Funa quote',prices:'💰 Ebisale',services:'🖨️ By\'otukola',delivery:'🚚 Okutuusa',location:'📍 Ekifo',human:'👤 Yogera n\'omuntu',lang:'🇬🇧 English',
      yes:'✅ Weewaawo, weereza',change:'✏️ Kyusa',cancel:'✖ Sazaamu',notSure:'Sinnamanya',today:'Leero',tomorrow:'Enkya',thisWeek:'Wiiki eno',nextWeek:'Wiiki ejja',noRush:'Tekyanguyiriza',
      tshirts:'T-shirts',flyers:'Flyers',banners:'Banners',cards:'Business cards',stickers:'Stickers / labels',books:'Ebitabo',other:'Ekirala'}
  }
};
function t(){return T[chat.lang];}

/* products the assistant recognises (with common misspellings) */
var PRODUCTS=[
  ['flyers',['flyer','flyers','flier','fliers','flayer','flayers','leaflet','leaflets','handbill','handbills']],
  ['brochures',['brochure','brochures','broucher','brouchers']],
  ['business cards',['business card','business cards','bcards','visiting card','visiting cards','cards']],
  ['T-shirts',['t-shirt','t-shirts','tshirt','tshirts','t shirt','t shirts','tee','tees','shirt','shirts']],
  ['polo shirts',['polo','polos','polo shirt','polo shirts']],
  ['hoodies',['hoodie','hoodies','sweater','sweaters']],
  ['caps',['cap','caps','hat','hats']],
  ['uniforms',['uniform','uniforms','yuniform','corporate wear','workwear','overall','overalls']],
  ['pull-up banners',['pull-up','pull up','pullup','roll-up','roll up','rollup','pull-up banner','roll-up banner']],
  ['banners',['banner','banners','bbaana','backdrop','backdrops','teardrop','flag','flags']],
  ['posters',['poster','posters']],
  ['billboards / signs',['billboard','billboards','sign','signs','signage','signpost']],
  ['stickers',['sticker','stickers','decal','decals','vinyl']],
  ['labels',['label','labels','packaging','carton','cartons','box','boxes','wrapper','wrappers']],
  ['books',['book','books','booklet','booklets','magazine','magazines','manual','manuals','report','reports','ebitabo','ekitabo']],
  ['notebooks / diaries',['notebook','notebooks','diary','diaries','notepad','notepads','exercise book','exercise books']],
  ['calendars',['calendar','calendars']],
  ['receipt / invoice books',['receipt book','receipt books','receipt','receipts','invoice book','invoice books','delivery book','transaction book']],
  ['letterheads / envelopes',['letterhead','letterheads','envelope','envelopes','stationery']],
  ['certificates',['certificate','certificates']],
  ['mugs',['mug','mugs','cup','cups']],
  ['water bottles',['bottle','bottles','water bottle']],
  ['pens',['pen','pens']],
  ['umbrellas',['umbrella','umbrellas']],
  ['bags',['bag','bags','tote','totes','tote bag']],
  ['engraving / awards',['engraving','engrave','plaque','plaques','award','awards','trophy','trophies','stamp','stamps','name tag','name tags']],
  ['design',['design','logo design','graphic design','artwork']]
];
function findProduct(q){for(var i=0;i<PRODUCTS.length;i++){if(hasWord(q,PRODUCTS[i][1])) return PRODUCTS[i][0];}return '';}

var WEEKDAYS='monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun';
var MONTHS='january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec';
function findDeadline(q){
  var pats=[
    new RegExp('\\b(?:by|before|on|for|latest)?\\s*(today|tonight|tomorrow|leero|enkya|asap|urgent(?:ly)?|this week|next week|this month|end of (?:the )?(?:week|month)|wiiki eno|wiiki ejja)\\b','i'),
    new RegExp('\\b(?:by|before|on|for)?\\s*(?:next\\s+)?('+WEEKDAYS+')\\b','i'),
    new RegExp('\\b(\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:'+MONTHS+')|(?:'+MONTHS+')\\s+\\d{1,2}(?:st|nd|rd|th)?)\\b','i'),
    /\b(\d{1,2}[\/\-.]\d{1,2}(?:[\/\-.]\d{2,4})?)\b/,
    /\b(in\s+\d+\s+(?:days?|weeks?))\b/i
  ];
  for(var i=0;i<pats.length;i++){var m=q.match(pats[i]);if(m) return m[0].trim();}
  return '';
}
function findQty(q){
  var s=q.replace(/\b[aA]\s?[0-6]\b/g,' ')                         // paper sizes A4, A5
         .replace(/\b\d{1,2}[\/\-.]\d{1,2}([\/\-.]\d{2,4})?\b/g,' ') // dates
         .replace(/\+?\d[\d\s]{8,}\d/g,' ')                           // phone numbers
         .replace(/\b\d+\s*(?:mm|cm|m|ft|inch|in|x|by)\b/gi,' ')      // sizes like 2m, 3x6
         .replace(/\bx\s*\d+\b/gi,' ')
         .replace(/\b(?:20\d\d)\b/g,' ');                             // years
  var m=s.match(/\b(\d{1,3}(?:,\d{3})+|\d{1,7})\b/);
  if(!m) return '';
  var n=parseInt(m[1].replace(/,/g,''),10);
  return n>0?String(n):'';
}
function looksLikePhone(s){var d=s.replace(/\D/g,'');return d.length>=9&&d.length<=13;}
function normPhone(s){var d=s.replace(/\D/g,'');if(d.length===9) d='0'+d;if(d.indexOf('256')===0&&d.length===12) return '+'+d.slice(0,3)+' '+d.slice(3,6)+' '+d.slice(6,9)+' '+d.slice(9);
  if(d.length===10&&d.charAt(0)==='0') return d.slice(0,4)+' '+d.slice(4,7)+' '+d.slice(7);return s.trim();}
function cleanName(s){return s.replace(/^(?:my name is|i am|i'm|am|it's|its|this is|nze|erinnya lyange(?: ye)?|nnyitibwa)\s+/i,'').replace(/[^\p{L}\s.'-]/gu,'').replace(/\s+/g,' ').trim();}
function cap(s){return s.replace(/\b\p{L}/gu,function(c){return c.toUpperCase();});}

function newLead(){return {need:'',product:'',qty:'',deadline:'',name:'',phone:'',extra:[]};}

/* ----- UI ----- */
function buildChat(){
  if(document.getElementById('chatBox')) return;
  var btn=document.createElement('button');btn.id='chatBtn';btn.type='button';
  btn.setAttribute('aria-controls','chatBox');btn.setAttribute('aria-expanded','false');
  btn.innerHTML='💬 <span class="chatBtnText">Chat With Us • Luganda / English</span>';
  btn.addEventListener('click',toggleChat);
  var box=document.createElement('div');box.id='chatBox';box.setAttribute('role','dialog');box.setAttribute('aria-label','Chat with Paradise Assistant');
  box.innerHTML='<div id="chatHead"><div><b>Paradise Assistant</b><br><span>● Quotes in under a minute • English / Luganda</span></div><button type="button" id="chatClose" aria-label="Close chat">✕</button></div>'+
    '<div id="chatMsgs" role="log" aria-live="polite"></div>'+
    '<div class="quick" id="chatChips"></div>'+
    '<form id="chatForm"><label for="chatInput" class="sr-only">Your message</label><input id="chatInput" placeholder="Type your message…" autocomplete="off" enterkeyhint="send"><button>Send</button></form>';
  document.body.appendChild(btn);document.body.appendChild(box);
  document.getElementById('chatClose').addEventListener('click',toggleChat);
  document.getElementById('chatForm').addEventListener('submit',function(e){e.preventDefault();var i=document.getElementById('chatInput');var v=i.value;i.value='';if(v.trim()) userSays(v);});
  box.addEventListener('keydown',function(e){if(e.key==='Escape') toggleChat();});
  bot(t().hello);showMenu();
}
function toggleChat(){
  var b=document.getElementById('chatBox');var btn=document.getElementById('chatBtn');
  var open=!b.classList.contains('open');b.classList.toggle('open',open);btn.setAttribute('aria-expanded',open?'true':'false');
  document.documentElement.classList.toggle('chat-open',open);
  if(open){if(window.matchMedia&&!matchMedia('(max-width:600px)').matches) document.getElementById('chatInput').focus();}
  else{sendPartialIfUseful('Client closed the chat before confirming');btn.focus();}
}
function addMsg(html,who){
  var m=document.createElement('div');m.className='m '+who;m.innerHTML=html;
  var box=document.getElementById('chatMsgs');box.appendChild(m);box.scrollTop=box.scrollHeight;return m;
}
function bot(html,chips){
  var box=document.getElementById('chatMsgs');
  var typing=addMsg('<span class="dots"><i></i><i></i><i></i></span>','bot typing');
  setChips([]);
  setTimeout(function(){typing.remove();addMsg(html,'bot');if(chips) setChips(chips);box.scrollTop=box.scrollHeight;},450);
}
function setChips(list){
  var c=document.getElementById('chatChips');c.innerHTML='';
  list.forEach(function(ch){
    var b=document.createElement('button');b.type='button';b.textContent=ch[0];
    b.addEventListener('click',function(){userSays(ch[0],ch[1]);});
    c.appendChild(b);
  });
  c.hidden=!list.length;
}
function menuChips(){var c=t().chips;return [[c.quote,'#quote'],[c.prices,'#prices'],[c.services,'#services'],[c.delivery,'#delivery'],[c.location,'#location'],[c.human,'#human'],[c.lang,'#lang']];}
function showMenu(){setTimeout(function(){setChips(menuChips());},460);}

/* ----- conversation ----- */
function userSays(text,action){
  addMsg(esc(text),'user');chat.log.push('Client: '+text);
  resetIdle();
  if(!action&&chat.lang==='en'&&isLuganda(text)) chat.lang='lg';
  handle(text.trim(),action||'');
}
var LG_WORDS=['oli otya','otya','nsanyuse','nnyamba','ssente','sente','muwendo','omuwendo','webale','gyebale','bulungi','ssebo','nyabo','mpola','leero','enkya','nsaba','twagala','oyagala','mukola','mulina','muli','wali','ekifo','okutuusa','kulagira','okulagira','njagala','kunkolera','tukukolele','bbaana','sirimanyi','yamba','bisale','ebisale','mmeka','bimeka','ebitabo','ekitabo'];
function isLuganda(q){return hasWord(q,LG_WORDS);}

function handle(q,action){
  var lq=q.toLowerCase();var c=t().chips;
  // global actions
  if(action==='#lang'||(!action&&(lq==='luganda'||lq==='english'))){chat.lang=(action==='#lang'?(chat.lang==='en'?'lg':'en'):(lq==='luganda'?'lg':'en'));
    if(chat.step==='idle'||chat.step==='done'){bot(t().hello,menuChips());} else {ask(chat.step);} return;}
  if(action==='#cancel'||(!action&&chat.step!=='idle'&&chat.step!=='done'&&/^(cancel|stop|sazaamu|leka)$/i.test(lq))){chat.step='idle';chat.lead=null;bot(t().cancelled,menuChips());return;}

  // in the middle of an order
  if(chat.step!=='idle'&&chat.step!=='done'){
    // a question in the middle of the order: answer it, then continue
    var faq=!action&&/\?$/.test(q)?faqAnswer(lq):'';
    if(faq){bot(faq);setTimeout(function(){ask(chat.step);},500);return;}
    orderStep(q,action);return;
  }

  // not in an order
  var offer=chat.offer;chat.offer=null;   // what the bot last offered a quote for
  if(action==='#quote'){startOrder(offer||'');return;}
  if(action){var a=faqAnswer(action.slice(1));if(a){bot(a,action==='#services'?serviceChips():menuChips());return;}}
  // short replies to the bot's last question: "yes", "yes, for a birthday flier", "no"
  var yes=/^(yes|yeah|yea|yep|yup|ok|okay|sure|please|of course|definitely|go ahead|weewaawo|yee|kale)\b[\s.,!]*/i;
  var no=/^(no|nope|not now|later|no thanks|nedda)\b/i;
  if(yes.test(lq)){var rest=q.replace(yes,'').trim();
    startOrder(findProduct(rest.toLowerCase())?rest:(offer||rest));return;}
  if(no.test(lq)&&!findProduct(lq)){bot(chat.lang==='en'?'No problem! 🙂 Anything else I can help with?':'Kale! 🙂 Waliwo ekirala kye nnyinza okukuyamba?',menuChips());return;}
  var product=findProduct(lq),qty=findQty(lq);
  var priceQ=hasWord(lq,['price','prices','cost','costs','how much','charge','rate','rates','bisale','ebisale','ssente','sente','mmeka','muwendo','omuwendo']);
  var orderWords=hasWord(lq,['order','quote','quotation','i want','i need','we need','we want','make for me','print for me','njagala','twagala','kulagira','okulagira','kunkolera','tukukolele']);
  // "how much are 100 T-shirts?" / "I need 30 A5 flyers" -> start a quote with what we know
  if(product&&(qty||orderWords||priceQ)){startOrder(q);return;}
  if(orderWords&&!priceQ&&!hasWord(lq,['talk','person','human','call','muntu','yogera'])){startOrder(q);return;}
  // just a product name, e.g. "Design" or "birthday flyers" -> go straight to the quote
  if(product&&!/\?$/.test(q)&&!hasWord(lq,['do you','can you','mukola','musobola'])){startOrder(q);return;}
  var ans=faqAnswer(lq);
  if(ans){bot(ans,FAQ.services&&hasWord(lq,FAQ.services)?serviceChips():menuChips());return;}
  if(product){chat.offer=q;
    bot(chat.lang==='en'?'Yes, we can help with <b>'+esc(product)+'</b>! 🙂 Would you like a free quote? It takes under a minute.'
      :'Yee, tukola <b>'+esc(product)+'</b>! 🙂 Oyagala quote ku bwereere?',
      [[chat.lang==='en'?'✅ Yes, get a quote':'✅ Weewaawo','#quote'],[c.prices,'#prices'],[c.human,'#human']]);return;}
  bot(t().notUnderstood,[[c.quote,'#quote'],[c.human,'#human'],[c.services,'#services'],[c.prices,'#prices']]);
}
/* buttons shown after "Services": tapping one starts a quote for it */
function serviceChips(){var c=t().chips;return [[c.tshirts],[c.flyers],[c.banners],[c.cards],[c.stickers],[c.books],[chat.lang==='en'?'Design':'Dizayini'],[c.human,'#human']];}

function startOrder(firstText){
  chat.lead=newLead();chat.editing=false;chat.sent=false;chat._acked=false;chat._partialSent=false;
  if(firstText){absorbNeed(firstText);}
  nextStep();
}
function absorbNeed(text){
  var L=chat.lead,lq=text.toLowerCase();
  var p=findProduct(lq),q=findQty(lq),d=findDeadline(lq);
  if(p&&!L.product) L.product=p;
  if(q&&!L.qty) L.qty=q;
  if(d&&!L.deadline) L.deadline=tidyDeadline(d);
  var cleaned=text.replace(/^(hi|hello|hey|please|pliz|pls|yes|yeah|ok|okay|sure)\b[,.!\s]*/i,'')
    .replace(/^(do|can|could|will|would)\s+(you|u)\s+(also\s+)?(do|make|print|design|brand|offer|supply|sell|have|help with)?\s*/i,'')
    .replace(/^(mukola|musobola okukola|mulina)\s+/i,'')
    .replace(/^(for|a|an)\s+(a\s+|an\s+)?/i,'')
    .replace(/^(i|we)\s+(want|need|would like)\s+(to\s+(order|print|make)\s+)?/i,'')
    .replace(/^(njagala|twagala|nsaba|mbadde njagala)\s+(okulagira\s+)?/i,'')
    .replace(/^(how much (is|are|for|does|do)|price of|cost of|prices? for)\s+/i,'');
  if(d) cleaned=cleaned.replace(new RegExp(d.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'),' ');
  if(q) cleaned=cleaned.replace(new RegExp('(^|\\s)'+q.replace(/\B(?=(\d{3})+(?!\d))/g,',?')+'(\\s*(pcs|pieces|copies|units))?(?=\\s|$|[,.])','i'),' ');
  cleaned=cleaned.replace(/\?+$/,'').replace(/\s+/g,' ').replace(/^[\s,.\-–]+|[\s,.\-–]+$/g,'').trim();
  if(cleaned) cleaned=cleaned.charAt(0).toUpperCase()+cleaned.slice(1);
  if(!L.need) L.need=cleaned||p;
  else if(cleaned&&L.need.toLowerCase().indexOf(cleaned.toLowerCase())<0) L.extra.push(cleaned);
}
function nextStep(){
  var L=chat.lead;
  if(chat.editing){chat.editing=false;return confirmStep();}
  if(!L.need||!(L.product||L.need.length>2)) return ask('need');
  if(!L.qty&&L.product!=='design') return ask('qty');
  if(!L.deadline) return ask('deadline');
  if(!L.name) return ask('name');
  if(!L.phone) return ask('phone');
  confirmStep();
}
function needSummary(){var L=chat.lead;return esc((/^\d+$/.test(L.qty)?L.qty+' × ':'')+(L.need||L.product));}
function tidyDeadline(d){d=d.replace(/^(by|before|on|for|latest)\s+/i,'').trim();return d.charAt(0).toUpperCase()+d.slice(1);}
function ask(step){
  chat.step=step;var c=t().chips,L=chat.lead;
  var pre=(step!=='need'&&L&&L.need&&!chat._acked)?t().gotNeed(needSummary()):'';
  if(pre) chat._acked=true;
  if(step==='need') return bot(t().askNeed,[[c.tshirts],[c.flyers],[c.banners],[c.cards],[c.stickers],[c.books],[c.other,'#other'],[c.cancel,'#cancel']]);
  if(step==='qty') return bot(pre+t().askQty,[['10'],['50'],['100'],['500'],[c.notSure,'#notsure'],[c.cancel,'#cancel']]);
  if(step==='deadline') return bot(pre+t().askDeadline,[[c.today],[c.tomorrow],[c.thisWeek],[c.nextWeek],[c.noRush],[c.cancel,'#cancel']]);
  if(step==='name') return bot(pre+t().askName,[[c.cancel,'#cancel']]);
  if(step==='phone') return bot(t().askPhone(esc(L.name)),[[c.cancel,'#cancel']]);
}
function orderStep(q,action){
  var L=chat.lead,c=t().chips,lq=q.toLowerCase();
  switch(chat.step){
    case 'need':
      if(action==='#other'){bot(chat.lang==='en'?'Sure — just type what you need.':'Kale — wandiika ky\'oyagala.');return;}
      absorbNeed(q);chat._acked=false;return nextStep();
    case 'qty':
      if(action==='#notsure'){L.qty=chat.lang==='en'?'Not sure yet':'Sinnamanya';return nextStep();}
      var n=findQty(lq);
      if(!n){var d0=findDeadline(lq);if(d0&&!L.deadline) L.deadline=d0;
        if(findProduct(lq)){L.extra.push(q);}
        bot(chat.lang==='en'?'Please type a number, e.g. <b>100</b>. If you\'re not sure, tap "Not sure yet".':'Wandiika namba, e.g. <b>100</b>.',[['10'],['50'],['100'],['500'],[c.notSure,'#notsure']]);return;}
      L.qty=n;var d1=findDeadline(lq);if(d1&&!L.deadline) L.deadline=tidyDeadline(d1);return nextStep();
    case 'deadline':
      L.deadline=tidyDeadline(findDeadline(lq)||q);return nextStep();
    case 'name':
      if(looksLikePhone(q)){ // they gave the phone number first
        L.phone=normPhone(q);
        bot(chat.lang==='en'?'Thanks, I\'ve noted your number. And <b>your name</b>?':'Webale, namba ngiwandiise. <b>Erinnya lyo</b> ggwe ani?',[[c.cancel,'#cancel']]);return;}
      if(/\d/.test(q)||findProduct(lq)){ // looks like order details, not a name
        absorbNeed(q);
        bot(t().nameLooksLikeOrder,[[c.cancel,'#cancel']]);return;}
      var nm=cleanName(q);
      if(nm.length<2||nm.split(' ').length>5){bot(t().askName);return;}
      L.name=cap(nm);return nextStep();
    case 'phone':
      if(!looksLikePhone(q)){bot(t().badPhone,[[c.cancel,'#cancel']]);return;}
      L.phone=normPhone(q);return nextStep();
    case 'confirm':
      if(action==='#send'||(!action&&/^(yes|yeah|yep|ok|okay|correct|sure|send|weewaawo|yee|kale|bituufu)\b/i.test(lq))) return sendOrder();
      if(action==='#change'||(!action&&/^(no|change|edit|nedda|kyusa)\b/i.test(lq))){chat.step='change';
        var lb=t().labels;return bot(t().whichChange,[[lb.need,'#e-need'],[lb.qty,'#e-qty'],[lb.deadline,'#e-deadline'],[lb.name,'#e-name'],[lb.phone,'#e-phone']]);}
      // anything else typed at the confirm step is treated as extra details
      L.extra.push(q);return confirmStep();
    case 'change':
      var map={'#e-need':'need','#e-qty':'qty','#e-deadline':'deadline','#e-name':'name','#e-phone':'phone'};
      var f=map[action];
      if(!f){L.extra.push(q);return confirmStep();}
      if(f==='need'){L.need='';L.product='';L.extra=[];} else L[f]='';
      chat.editing=true;chat._acked=true;return ask(f);
    default:
      chat.step='idle';handle(q,action);
  }
}
function summaryHtml(){
  var L=chat.lead,lb=t().labels;
  var rows=[[lb.need,L.need+(L.extra.length?' — '+L.extra.join('; '):'')],[lb.qty,L.qty],[lb.deadline,L.deadline],[lb.name,L.name],[lb.phone,L.phone]];
  return '<div class="sum">'+rows.map(function(r){return '<div><span>'+esc(r[0])+'</span><b>'+esc(r[1]||'—')+'</b></div>';}).join('')+'</div>';
}
function confirmStep(){
  chat.step='confirm';var c=t().chips;
  bot(t().confirm+summaryHtml()+t().confirmQ,[[c.yes,'#send'],[c.change,'#change'],[c.cancel,'#cancel']]);
}
function leadText(title){
  var L=chat.lead||newLead();
  return title+'\nName: '+(L.name||'-')+'\nPhone: '+(L.phone||'-')+'\nItem: '+(L.need||'-')+(L.extra.length?' ('+L.extra.join('; ')+')':'')+
    '\nQuantity: '+(L.qty||'-')+'\nNeeded by: '+(L.deadline||'-')+'\nLanguage: '+(chat.lang==='lg'?'Luganda':'English');
}
function leadFields(status,reason){
  var L=chat.lead||newLead();
  return {subject:(status==='complete'?'New chat quote request':'Unfinished chat')+' - '+(L.name||'Unknown')+' - '+(L.need||''),
    name:L.name,phone:L.phone,need:L.need+(L.extra.length?' ('+L.extra.join('; ')+')':''),quantity:L.qty,deadline:L.deadline,
    language:chat.lang==='lg'?'Luganda':'English',status:status,reason:reason||'',conversation:chat.log.slice(-30).join('\n')};
}
function sendOrder(){
  chat.step='sending';var L=chat.lead;
  addMsg(esc(t().sending),'bot sending');setChips([]);
  var msg=leadText('NEW QUOTE REQUEST - Paradise website chat');var wa=waLink(msg+'\n\n(I will attach my artwork / logo here if I have one.)');
  sendLead('chat-lead',leadFields('complete','')).then(function(){
    chat.sent=true;chat.step='done';clearTimeout(chat.idleTimer);
    removeSending();bot(t().sent(esc(L.name),esc(L.phone))+'<br><a class="chatwa" href="'+wa+'" target="_blank" rel="noopener">'+t().sendWA+'</a>',menuChips());
  }).catch(function(err){
    chat.step='confirm';removeSending();
    bot(t().sendFail+'<br><a class="chatwa" href="'+wa+'" target="_blank" rel="noopener">'+t().sendWA+'</a><br><span class="small">'+esc(friendlyReason(err))+'</span>',
      [[t().chips.yes,'#send'],[t().chips.cancel,'#cancel']]);
  });
}
function removeSending(){var s=document.querySelector('#chatMsgs .sending');if(s) s.remove();}
/* if someone leaves half-way but already gave a phone number, the team still gets it */
function sendPartialIfUseful(reason){
  var L=chat.lead;
  if(!L||chat.sent||!L.phone||chat.step==='idle'||chat.step==='done'||chat.step==='sending'||chat._partialSent) return;
  chat._partialSent=true;sendLead('chat-lead',leadFields('unfinished',reason)).catch(function(){});
}
function resetIdle(){clearTimeout(chat.idleTimer);chat.idleTimer=setTimeout(function(){sendPartialIfUseful('No reply for 3 minutes');},180000);}

/* answers to common questions (only facts stated on this website) */
function faqAnswer(k){
  var lg=chat.lang==='lg';var is=function(w){return k===w||hasWord(k,FAQ[w]);};
  if(is('prices')) return lg?'Ebisale bisinziira ku <b>kika, bimeka, obunene, ebikozesebwa n\'obudde</b>, n\'olwekyo buli mulimu tugukolera quote yaagwo — ku bwereere, tewali kweyama. Gamba nze ky\'oyagala ne bimeka, nkufunire quote kati.'
    :'Prices depend on <b>the item, quantity, size, materials and deadline</b> — bigger quantities cost less per piece. We quote every job for free, with no obligation. Tell me what you need and how many, and I\'ll get you a quote now.';
  if(is('human')) return lg?'Yogera naffe butereevu: ☎️ <b>'+PHONES+'</b><br>✉️ <b>'+EMAIL+'</b><br><a class="chatwa" href="'+waLink('Hello Paradise!')+'" target="_blank" rel="noopener">💬 WhatsApp ffe</a>'
    :'Talk to our team directly: ☎️ <b>'+PHONES+'</b><br>✉️ <b>'+EMAIL+'</b><br><a class="chatwa" href="'+waLink('Hello Paradise!')+'" target="_blank" rel="noopener">💬 WhatsApp us</a>';
  if(is('location')) return lg?'📍 <b>Ddembelyo House, Room DH-283, Nasser Road, Kampala</b>. Tutuusa ne ku mulyango gwo. Tukubire essimu nga tonnajja: <b>'+PHONES+'</b>.'
    :'📍 <b>Ddembelyo House, Room DH-283, Nasser Road, Kampala</b> (central Kampala). We also deliver to your door. Please call before visiting: <b>'+PHONES+'</b>.';
  if(is('delivery')) return lg?'Yee, tutuusa <b>ku mulyango gwo</b> mu Kampala; ssente z\'okutuusa zisinziira ku kifo. Buli mulimu tugukebera nga tetunnagutuusa. Tugambe ddi lw\'obyetaaga tukukakase obudde.'
    :'Yes — <b>doorstep delivery in Kampala</b>; the delivery fee depends on your location. Every job is checked before delivery. Tell us your deadline and we\'ll confirm the timing.';
  if(is('payment')) return lg?'Tukuweereza engeri y\'okusasula (<b>Mobile Money oba Bank</b>) ng\'omaze okukkiriza quote.'
    :'We share payment details (<b>Mobile Money or bank</b>) after you approve the final quote.';
  if(is('artwork')) return lg?'Weereza logo / dizayini yo ku WhatsApp oba email ('+EMAIL+') — JPG, PNG, PDF, AI oba CDR. Bw\'oba tolina, tusobola okugikukolera.'
    :'Send your logo / design on WhatsApp or email ('+EMAIL+') — JPG, PNG, PDF, AI or CDR. No design yet? Our designers can make one for you.';
  if(is('services')) return lg?'Tukola: <b>Banners & signage • Printing (digital & offset) • T-shirts, polos, uniforms (DTF / embroidery) • Stickers, labels & packaging • Promotional items • Stationery • Engraving & laser cutting • Dizayini</b>. Oyagala ki?'
    :'We do: <b>Banners & signage • Digital & offset printing • T-shirts, polos & uniforms (DTF / embroidery) • Stickers, labels & packaging • Promotional items • Stationery • Engraving & laser cutting • Graphic design</b>. What do you need?';
  if(is('machines')) return lg?'Tukola byonna munda n\'ebyuma 17: offset press, large format printer, DTF printers, laser cutters & engravers, label press, digital colour press, n\'ebyokusala n\'okusiba. Laba <a href="machines.html">Machines</a>.'
    :'We produce in-house with 17 machines: offset press, large format printer, DTF printers, laser cutters & engravers, label press, digital colour press, plus cutting and finishing. See <a href="machines.html">Machines</a>.';
  if(is('clients')) return lg?'Tukoledde ebitongole bya gavumenti, banka, ebibiina by\'obwannakyewa ne kampuni. Laba <a href="track-record.html">Track Record</a>.'
    :'We work with government agencies, banks, NGOs and companies. See our <a href="track-record.html">Track Record</a>.';
  if(is('thanks')) return lg?'Webale nnyo! 🙏 Waliwo ekirala?':'You\'re welcome! 🙏 Anything else I can help with?';
  if(is('hello')) return t().hello;
  return '';
}
var FAQ={
  prices:['price','prices','cost','costs','how much','charge','charges','rate','rates','expensive','cheap','discount','bisale','ebisale','ssente','sente','mmeka','muwendo','omuwendo'],
  human:['human','person','someone','agent','talk','speak','call','phone number','contact','whatsapp','email','muntu','yogera','namba'],
  location:['location','located','where','address','office','directions','find you','ekifo','muli','wali','mbasanga'],
  delivery:['deliver','delivery','transport','how long','turnaround','ready','time','days','okutuusa','tuusa','bbanga'],
  payment:['pay','payment','mobile money','momo','airtel money','bank','deposit','okusasula','sasula'],
  artwork:['artwork','logo','file','files','design file','upload','send design','dizayini'],
  services:['service','services','offer','what do you do','what do you make','products','mukola','mulina','by\'otukola'],
  machines:['machine','machines','equipment','ebyuma'],
  clients:['client','clients','track record','experience','portfolio','worked for'],
  thanks:['thanks','thank you','thank u','webale','webale nnyo'],
  hello:['hello','hi','hey','good morning','good afternoon','good evening','oli otya','gyebale','gyebale ko']
};

/* ---------- start ---------- */
buildChat();
initForms();
