import {isDemo} from './rehearsal.ts';
export type ParticipantAuth={token:string;personId:string;role:'guest'|'performer'|'reception'|'admin';editorTeamIds:string[];expiresAt:string};
const storageKey=()=>`revibe-session-v1-${window.__REVIBE_CLOUD__?.environment||'preview'}`;
let current:ParticipantAuth|null=null;
export function participantMode(){return !isDemo()&&!!window.__REVIBE_CLOUD__&&!window.__REVIBE_CLOUD__.ownerOnly;}
export function readAuth(){try{const stored=JSON.parse(localStorage.getItem(storageKey())||'null');current=stored&&Date.parse(stored.expiresAt)>Date.now()?stored:null;}catch{current=null;}return current;}
export function writeAuth(auth:ParticipantAuth|null){current=auth;try{if(auth)localStorage.setItem(storageKey(),JSON.stringify(auth));else localStorage.removeItem(storageKey());}catch{/* Session still works until the page closes. */}}
export function sessionFields(){return current?{personId:current.personId,sessionToken:current.token}:{};}
