import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

process.env.JELLY_DB=':memory:';
const { go,one,all }=await import('../lib/db.mjs');
const { supportAction, conversations, unread }=await import('../lib/support.mjs');
const { discordSettings, createDiscordBridge }=await import('../lib/support-discord.mjs');
function account(id,role='user') {
  const user={id,email:id+'@example.test',role};
  go('INSERT INTO users(id,email,name,role,pass,created,seen) VALUES(?,?,?,?,?,?,?)',id,user.email,id,role,'-',1,1);
  return user;
}
const customer=account('customer'), admin=account('staff','admin'), other=account('other');
const act=(user,action,id,text,fields={})=>supportAction(user,user.role==='admin',{request:randomUUID(),action,id,text,...fields});
const first=act(customer,'send',null,'My video is stuck',{category:'Exports'});

test('only the owner and admins can access or modify a ticket',()=>{
  assert.equal(conversations(customer,false).active.category,'Exports');
  assert.throws(()=>conversations(other,false,{id:first}),{status:404});
  assert.throws(()=>conversations(customer,true),{status:403});
  assert.throws(()=>act(other,'send',first,'not mine'),{status:404});
  assert.throws(()=>act(other,'close',first),{status:404});
  assert.throws(()=>act(customer,'priority',first),{status:403});
  assert.throws(()=>act(customer,'send',null,'duplicate'),{status:409});
  assert.throws(()=>act(customer,'send',first,' '.repeat(4)),{status:400});
  assert.throws(()=>act(customer,'send',first,'a'.repeat(1501)),{status:400});
});

test('assignment, priority, private notes and queue search are admin only',()=>{
  act(admin,'claim',first);
  assert.throws(()=>act(account('second','admin'),'claim',first),{status:409});
  act(admin,'priority',first,null,{priority:true});
  act(admin,'note',first,'For staff only');
  const inbox=conversations(admin,true,{view:'mine',q:'stuck'});
  assert.equal(inbox.total,1);
  assert.equal(inbox.counts.priority,1);
  assert.equal(inbox.counts.waiting,1);
  assert.equal(inbox.notes[0].body,'For staff only');
  const publicData=JSON.stringify(conversations(customer,false));
  assert.doesNotMatch(publicData,/For staff only|staff@example|assigned|priority|channel/);
});

test('retries deduplicate and reading an old message does not clear a newer reply',()=>{
  const request=randomUUID();
  for(let i=0;i<2;i++)act(admin,'send',first,'Checking now',{request});
  assert.equal(unread(customer),1);
  const last=conversations(customer,false).messages.at(-1).id;
  act(admin,'send',first,'Done');
  act(customer,'read',first,null,{last});
  assert.equal(unread(customer),1);
  assert.equal(conversations(admin,true).counts.waiting,0);
  assert.throws(()=>act(customer,'read',first,null,{last:9999}),{status:400});
});

test('a closed ticket retains history and reopening respects the open-ticket limit',()=>{
  act(customer,'close',first);
  assert.throws(()=>act(admin,'send',first,'reply'),{status:409});
  assert.equal(conversations(admin,true,{closed:true}).total,1);
  act(admin,'reopen',first);
  act(admin,'close',first);
  const next=act(customer,'send',null,'new issue');
  assert.notEqual(next,first);
  assert.throws(()=>act(admin,'reopen',first),{status:409});
  assert.equal(conversations(customer,false,{id:first}).active.status,'closed');
});

test('Discord is opt-in and cannot use the everyone role',()=>{
  assert.equal(discordSettings({}),null);
  assert.equal(discordSettings({DISCORD_BOT_TOKEN:'test',DISCORD_GUILD_ID:'100000000000000000',
    DISCORD_SUPPORT_ROLE_ID:'100000000000000000',DISCORD_SUPPORT_CATEGORY_ID:'200000000000000000'}),null);
});

test('the Discord bridge creates a private channel, retries, filters staff and syncs in both directions',async()=>{
  const guild='100000000000000000',role='200000000000000000',category='300000000000000000',bot='400000000000000000';
  const channel='500000000000000000',agent='600000000000000000',outsider='700000000000000000';
  const buyer=account('ticketOwner');
  const id=supportAction(buyer,false,{action:'send',request:randomUUID(),text:'Help @everyone'},true);
  act(admin,'note',id,'Private account note');
  let room,created=0,fail=true;
  const outgoing=[], messages=[];
  const sync=createDiscordBridge({token:'fake',guild,role,category},async(url,init)=>{
    const path=new URL(url).pathname.replace('/api/v10','');
    const data=init.body?JSON.parse(init.body):null;
    if(path==='/users/@me')return Response.json({id:bot,bot:true});
    if(path==='/guilds/'+guild+'/channels'){
      if(!data)return Response.json([{type:4,id:category}]);
      created++;
      room={...data,guild_id:guild,id:channel};
      return Response.json(room);
    }
    if(path==='/channels/'+channel)return Response.json(room);
    if(path.endsWith('/messages')){
      if(!data)return Response.json(messages);
      if(fail){fail=false;return Response.json({},{status:503});}
      outgoing.push(data);
      return Response.json({id:'80000000000000000'+outgoing.length,channel_id:channel});
    }
    if(path.includes('/members/')){
      const user=path.split('/').at(-1);
      return Response.json({user:{id:user},roles:user===agent?[role]:[]});
    }
    throw Error('Unexpected request');
  });
  const retry=async()=>{go('UPDATE support_tickets SET retry=0 WHERE id=?',id);await sync();};
  await sync();
  assert.match(one('SELECT issue FROM support_tickets WHERE id=?',id).issue,/503/);
  assert.equal(room.permission_overwrites[0].id,guild);
  assert.equal(room.permission_overwrites[0].deny,'1024');
  assert.equal(room.permission_overwrites[1].id,role);
  await retry();
  assert.equal(created,1);
  assert.equal(outgoing.length,1);
  assert.ok(outgoing[0].enforce_nonce);
  assert.deepEqual(outgoing[0].allowed_mentions.parse,[]);
  assert.match(outgoing[0].content,/Help @everyone/);
  const add=(author,content,extra={})=>messages.unshift({channel_id:channel,type:0,author:{id:author,bot:author===bot},content,id:'90000000000000000'+messages.length,...extra});
  add(bot,'echo');add(outsider,'Unauthorized');add(agent,'// team note');add(agent,'automated',{webhook_id:'x'});
  add(agent,'First response');add(agent,'Second response');
  await retry();await retry();
  assert.deepEqual(conversations(buyer,false).messages.map(m=>m.body),['Help @everyone','First response','Second response']);
  assert.equal(unread(buyer),2);
  act(admin,'send',id,'Inbox follow-up');
  room.permission_overwrites.push({id:outsider,type:1,allow:'1024',deny:'0'});
  await retry();
  assert.equal(outgoing.length,1);
  room.permission_overwrites.pop();
  await retry();
  assert.equal(outgoing.length,2);
  assert.match(outgoing[1].content,/Inbox follow-up/);
  assert.doesNotMatch(JSON.stringify(outgoing),/Private account note|new issue/);
  add(agent,'!close');await retry();
  assert.equal(conversations(buyer,false).active.status,'closed');
  assert.equal(all('SELECT * FROM support_tickets WHERE channel IS NOT NULL').length,1);
});
