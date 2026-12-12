// In-memory, bounded editor history. No persistence of unpublished content in browser storage.
const clone=v=>JSON.parse(JSON.stringify(v));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function createHistory(limit=50){
 if(!Number.isInteger(limit)||limit<2||limit>100)throw Error('history limit');
 let entries=[],cursor=-1,saved=null;
 const current=()=>cursor<0?null:clone(entries[cursor].value);
 return {
  reset(value){saved=clone(value);entries=[{label:'Αρχική κατάσταση',value:clone(value)}];cursor=0;},
  clear(){entries=[];cursor=-1;saved=null;},
  record(value,label='Επεξεργασία'){
   if(cursor<0||same(entries[cursor].value,value))return false;
   entries=entries.slice(0,cursor+1);entries.push({label,value:clone(value)});
   if(entries.length>limit)entries.shift();cursor=entries.length-1;return true;
  },
  undo(){if(cursor>0)cursor--;return current();},
  redo(){if(cursor>=0&&cursor<entries.length-1)cursor++;return current();},
  jump(index){if(Number.isInteger(index)&&index>=0&&index<entries.length)cursor=index;return current();},
  current,
  get canUndo(){return cursor>0;},get canRedo(){return cursor>=0&&cursor<entries.length-1;},
  get dirty(){return cursor>=0&&!same(entries[cursor].value,saved);},
  list(){return entries.map((x,i)=>({label:x.label,index:i,current:i===cursor}));}
 };
}
const pair=(el,en)=>({el,en});
const heading=(el,en)=>({type:'heading',text:pair(el,en),size:'large'});
const body=(el,en,style={})=>({type:'text',text:pair(el,en),...style});
const button=(el,en,path)=>({type:'button',text:pair(el,en),path});
const design=(columns='one',spacing='normal',width='original')=>({columns,spacing,width,motion:'none'});
const panel={span:'half',surface:'panel',padding:'roomy'};
const templates={
 landing:{title:pair('Νέα παρουσίαση','New landing page'),description:pair('Παρουσίασε την ιδέα σου.','Introduce your idea.'),design:design('two','airy'),blocks:[heading('Η ιδέα','The idea'),body('Πρόσθεσε εδώ την περιγραφή της ιδέας.','Add your idea description here.'),body('Δυνατότητα 1','Feature 1',panel),body('Δυνατότητα 2','Feature 2',panel),button('Επικοινωνία','Contact','/contact')]},
 project:{title:pair('Νέο έργο','New project'),description:pair('Παρουσίαση του έργου.','Project overview.'),design:design('two'),blocks:[heading('Ο στόχος','The goal'),body('Περιέγραψε το πρόβλημα.','Describe the problem.'),body('Τεχνολογίες','Technologies',panel),body('Υλοποίηση','Implementation',panel),heading('Αποτελέσματα','Results'),body('Πρόσθεσε τα αποτελέσματα.','Add the results.'),button('Όλα τα έργα','All projects','/explorer')]},
 article:{title:pair('Νέο άρθρο','New article'),description:pair('Σύντομη περίληψη άρθρου.','A short article summary.'),design:design('one','normal','narrow'),blocks:[heading('Εισαγωγή','Introduction'),body('Γράψε την εισαγωγή.','Write your introduction.'),heading('Κύριο θέμα','Main topic'),body('Ανάπτυξε το θέμα.','Expand on the topic.'),heading('Συμπέρασμα','Conclusion'),body('Πρόσθεσε το συμπέρασμα.','Add your conclusion.')]},
 services:{title:pair('Υπηρεσίες','Services'),description:pair('Τι μπορώ να προσφέρω.','What I can offer.'),design:design('two','airy'),blocks:[heading('Υπηρεσίες','Services'),body('Web development','Web development',panel),body('Software development','Software development',panel),body('AI & Automation','AI & Automation',panel),body('Hardware projects','Hardware projects',panel),button('Στείλε μήνυμα','Get in touch','/contact')]},
 contact:{title:pair('Επικοινωνία','Contact'),description:pair('Ας συζητήσουμε το επόμενο έργο.','Discuss your next project.'),design:design('one','normal','narrow'),blocks:[heading('Πώς μπορώ να βοηθήσω;','How can I help?'),body('Περιέγραψε εδώ τον τρόπο συνεργασίας.','Describe your collaboration process here.'),button('Φόρμα επικοινωνίας','Contact form','/contact')]}
};
export const templateNames=Object.freeze(Object.keys(templates));
export function getTemplate(name){return Object.hasOwn(templates,name)?clone(templates[name]):null;}
