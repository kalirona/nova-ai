import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

const COLORS: Record<string, string> = {
  teal: '#14b8a6', emerald: '#10b981', violet: '#8b5cf6',
  rose: '#f43f5e', amber: '#f59e0b', sky: '#0ea5e9', orange: '#f97316',
};

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const agent = await db.agent.findUnique({ where: { id } });
  if (!agent || String(agent.status) !== 'active') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  let s: Record<string, unknown> = {};
  try { s = JSON.parse(String(agent.widgetSettings)); } catch { /* */ }

  const c = COLORS[String(s.primaryColor)] || COLORS.teal;
  const dk = String(s.theme) === 'dark';
  const bg = dk ? '#1a1a2e' : '#fff';
  const fg = dk ? '#e2e8f0' : '#1e293b';
  const mbg = dk ? '#2a2a3e' : '#f1f5f9';
  const ibg = dk ? '#2a2a3e' : '#f8fafc';
  const bc = dk ? '#333' : '#e2e8f0';
  const ic = dk ? '#444' : '#e2e8f0';
  const mt = dk ? '#555' : '#94a3b8';
  const avatar = esc(String(s.avatar || '🤖'));
  const title = esc(String(s.title || agent.name));
  const sub = esc(String(s.subtitle || 'We typically reply in minutes'));
  const ph = esc(String(s.placeholder || 'Type your message...'));
  const greet = esc(String(agent.greeting || 'Hi! I\'m ' + agent.name + '. How can I help?'));

  // Build CSS
  const css = '*{box-sizing:border-box;margin:0;padding:0}' +
    'html,body{height:100%;font-family:system-ui,sans-serif}' +
    'body{display:flex;flex-direction:column;height:100vh;background:' + bg + ';color:' + fg + '}' +
    '.h{padding:14px 16px;background:' + c + ';color:#fff;display:flex;align-items:center;gap:10px;flex-shrink:0}' +
    '.ms{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:10px}' +
    '.m{max-width:85%;padding:10px 14px;border-radius:16px;font-size:14px;line-height:1.5;word-wrap:break-word;white-space:pre-wrap}' +
    '.u{align-self:flex-end;background:' + c + ';color:#fff;border-bottom-right-radius:4px}' +
    '.a{align-self:flex-start;background:' + mbg + ';color:' + fg + ';border-bottom-left-radius:4px}' +
    '.ft{padding:12px 16px;border-top:1px solid ' + bc + ';display:flex;gap:8px;flex-shrink:0}' +
    '.ft input{flex:1;padding:10px 14px;border-radius:12px;border:1px solid ' + ic + ';background:' + ibg + ';color:' + fg + ';font-size:14px;outline:none}' +
    '.ft button{width:40px;height:40px;border-radius:12px;border:none;background:' + c + ';color:#fff;cursor:pointer;flex-shrink:0}' +
    '.p{text-align:center;padding:4px 0 8px;font-size:10px;color:' + mt + ';flex-shrink:0}' +
    '.p a{color:' + c + ';text-decoration:none}';

  // Build body HTML
  const body = '<div class="h"><span style="font-size:22px">' + avatar + '</span><div><div style="font-size:15px;font-weight:600">' + title + '</div><div style="font-size:11px;opacity:.85">' + sub + '</div></div></div>' +
    '<div class="ms" id="ms"></div>' +
    '<div class="ft"><input id="i" placeholder="' + ph + '" autocomplete="off"/><button id="s">&#10148;</button></div>' +
    '<div class="p">Powered by <a href="https://businesshub.ai" target="_blank">BusinessHub AI</a></div>';

  // Build JS with session tracking
  const js = '(function(){' +
    'var E="' + id + '",B=location.origin,ms=[],me=document.getElementById("ms"),inp=document.getElementById("i"),sb=document.getElementById("s"),busy=false;' +
    // Visitor ID: persist per agent in localStorage
    'var VID=localStorage.getItem("bh_vid_"+E);if(!VID){VID="v_"+Math.random().toString(36).substr(2,9)+Date.now().toString(36);try{localStorage.setItem("bh_vid_"+E,VID)}catch(e){}}' +
    // Conversation ID: persist per agent in localStorage
    'var CID=localStorage.getItem("bh_cid_"+E)||"";' +
    'function add(r,t){var d=document.createElement("div");d.className="m "+(r==="user"?"u":"a");d.textContent=t;me.appendChild(d);me.scrollTop=me.scrollHeight}' +
    'function send(){var t=inp.value.trim();if(!t||busy)return;busy=true;sb.disabled=true;inp.value="";add("user",t);ms.push({role:"user",content:t});' +
    'var ty=document.createElement("div");ty.className="m a";ty.id="t";ty.textContent="Typing...";me.appendChild(ty);me.scrollTop=me.scrollHeight;' +
    // Send with conversationId and visitorId
    'var payload={messages:ms,visitorId:VID};if(CID){payload.conversationId=CID}' +
    'fetch(B+"/api/widget/"+E+"/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}).then(function(r){' +
    'if(!r.ok)return r.json().then(function(e){var x=document.getElementById("t");if(x)x.remove();add("a",e.error||"Error.")});' +
    'var rd=r.body.getReader(),dc=new TextDecoder(),buf="",full="";' +
    'function read(){rd.read().then(function(res){if(res.done){var x=document.getElementById("t");if(x)x.remove();if(full)add("a",full);else add("a","No response.");return}' +
    'buf+=dc.decode(res.value,{stream:true});var lines=buf.split("\\n");buf=lines.pop();' +
    'for(var i=0;i<lines.length;i++){if(!lines[i].startsWith("data: "))continue;var data=lines[i].slice(6).trim();if(data==="[DONE]")continue;' +
    // Parse content and conversationId from response
    'try{var p=JSON.parse(data);if(p.content){full+=p.content;var x=document.getElementById("t");if(x)x.textContent=full;else add("a",full);me.scrollTop=me.scrollHeight}' +
    'if(p.conversationId&&!CID){CID=p.conversationId;try{localStorage.setItem("bh_cid_"+E,CID)}catch(e){}}}' +
    'catch(e){}}' +
    'read()}).catch(function(){var x=document.getElementById("t");if(x)x.remove();add("a","Network error.")})}' +
    'read()}).catch(function(){var x=document.getElementById("t");if(x)x.remove();add("a","Network error.")}).finally(function(){busy=false;sb.disabled=false;inp.focus()})}' +
    'sb.onclick=send;inp.onkeydown=function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send()}};' +
    'var g=' + JSON.stringify(greet) + ';if(g){add("a",g);ms.push({role:"assistant",content:g})}inp.focus()})()';

  const html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>' + title + '</title><style>' + css + '</style></head><body>' + body + '<script>' + js + '<\/script></body></html>';

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    },
  });
}