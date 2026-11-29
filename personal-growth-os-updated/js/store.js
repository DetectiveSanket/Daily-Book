const DB_KEY='personal-growth-os-complete-v1';
const isoToday=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const blankEntry=()=>({title:'',slogan:'',activities:[],summary:'',learned:'',understood:'',challenge:'',mood:0,tomorrowPlan:'',focusTaskIds:[],photos:[],createdAt:new Date().toISOString(),updatedAt:null});
const initialState=()=>({version:1,tasks:[
 {id:'t1',title:'Review the API integration',category:'Engineering',priority:'High',status:'In Progress',plannedDate:isoToday(),createdAt:new Date().toISOString(),postponements:[],recurrence:'None',focus:true},
 {id:'t2',title:'Practice two DSA problems',category:'Learning',priority:'Medium',status:'Pending',plannedDate:isoToday(),createdAt:new Date().toISOString(),postponements:[],recurrence:'None',focus:true},
 {id:'t3',title:'Read about microservices architecture',category:'Engineering',priority:'Low',status:'Pending',plannedDate:isoToday(),createdAt:new Date().toISOString(),postponements:[],recurrence:'None',focus:false}
 ],entries:{},learning:[
 {id:'l1',title:'Microservices Architecture',domain:'Engineering',priority:'High',status:'In Progress',description:'Understand service communication, API gateways and service discovery.',targetDate:'',notes:[{id:'n1',date:isoToday(),text:'Captured this topic as a learning priority.'}],links:[]},
 {id:'l2',title:'Explore Next.js App Router',domain:'Frontend',priority:'Medium',status:'Pending',description:'Explore routing, server components and rendering strategies.',targetDate:'',notes:[],links:[]},
 {id:'l3',title:'Redis caching patterns',domain:'Backend',priority:'Low',status:'Completed',description:'Understand cache-aside and invalidation basics.',targetDate:'',notes:[{id:'n2',date:isoToday(),text:'Reviewed cache-aside pattern.'}],links:[]}
 ],domains:['Engineering','AI / ML','Frontend','Backend','Cloud & DevOps','Communication','Personal Development'],categories:['General','Engineering','Learning','Personal'],inbox:[{id:'i1',text:'Look into vector database indexing strategies',type:'Learning idea',createdAt:new Date().toISOString()},{id:'i2',text:'Remember to review the project architecture',type:'Task',createdAt:new Date().toISOString()}],milestones:[{id:'m1',title:'Build a production-style AI project',description:'Take an idea from architecture through deployment.',targetDate:'',status:'In Progress',progress:35,priority:'High'},{id:'m2',title:'Improve communication skills',description:'Practice clear technical explanations.',targetDate:'',status:'In Progress',progress:15,priority:'Medium'}],reminders:[],entries:{},settings:{theme:'dark'}});
let appState;
function loadState(){try{const raw=localStorage.getItem(DB_KEY);if(!raw)return initialState();const parsed=JSON.parse(raw);return {...initialState(),...parsed,settings:{...initialState().settings,...parsed.settings}}}catch(e){return initialState()}}
function saveState(){localStorage.setItem(DB_KEY,JSON.stringify(appState))}
function getEntry(date){if(!appState.entries[date])appState.entries[date]=blankEntry();return appState.entries[date]}
function addDays(date,days){const d=new Date(`${date}T12:00:00`);d.setDate(d.getDate()+days);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function formatDate(date,opts={weekday:'long',month:'long',day:'numeric',year:'numeric'}){if(!date)return '';return new Date(`${date}T12:00:00`).toLocaleDateString(undefined,opts)}
function uid(prefix='id'){return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,7)}`}
appState=loadState();
