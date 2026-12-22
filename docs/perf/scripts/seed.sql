insert into "User"(id,email,username,password,nickname,"lastSeenAt")
select 'pu'||g, 'pu'||g||'@t.io', 'perf_user_'||g, (select password from "User" where username='perfuser'), 'Perf User '||g, now()-(g||' minutes')::interval from generate_series(1,2000) g;
insert into "Room"(id,title) select gen_random_uuid(), 'dm:'||least(u.id,p.id)||':'||greatest(u.id,p.id) from "User" p, (select id from "User" where username='perfuser') u where p.id like 'pu%' and substring(p.id from 3)::int <= 60;
insert into "Room"(id,title) select gen_random_uuid(), 'dm:pu'||a||':pu'||b from (select distinct least(x,y) a, greatest(x,y) b from (select (random()*1999+1)::int x,(random()*1999+1)::int y from generate_series(1,3500)) s where x<>y) t where not exists (select 1 from "Room" where title='dm:pu'||a||':pu'||b);
insert into "RoomMember"("roomId","userId") select r.id, split_part(r.title,':',2) from "Room" r where r.title like 'dm:%' on conflict do nothing;
insert into "RoomMember"("roomId","userId") select r.id, split_part(r.title,':',3) from "Room" r where r.title like 'dm:%' on conflict do nothing;
insert into "Message"(id,type,content,"senderId","createdAt","roomId")
select gen_random_uuid(),'TEXT','сообщение '||g, case when g%2=0 then split_part(r.title,':',2) else split_part(r.title,':',3) end, now()-((120-g)*7||' minutes')::interval, r.id
from "Room" r, generate_series(1,120) g where r.title like 'dm:%';
insert into "Message"(id,type,content,"senderId","createdAt","roomId")
select gen_random_uuid(),'TEXT','общий '||g,'pu'||((g%2000)+1), now()-((100000-g)||' seconds')::interval,'00000000-0000-0000-0000-000000000001' from generate_series(1,100000) g;
insert into "RoomMember"("roomId","userId") select '00000000-0000-0000-0000-000000000001', id from "User" on conflict do nothing;
insert into "RoomReadState"("roomId","userId","lastReadAt","updatedAt") select m."roomId", m."userId", now()-interval '400 minutes', now() from "RoomMember" m where m."roomId" <> '00000000-0000-0000-0000-000000000001' on conflict do nothing;
insert into "Friendship"(id,"requesterId","addresseeId",accepted) select gen_random_uuid(),'pu'||a,'pu'||(a+1),true from generate_series(1,1990,1) a on conflict do nothing;
insert into "Friendship"(id,"requesterId","addresseeId",accepted) select gen_random_uuid(),(select id from "User" where username='perfuser'),'pu'||a,true from generate_series(1,60) a;
insert into "PushSubscription"(id,"userId",endpoint,p256dh,auth,"updatedAt") select 'ps'||g,(select id from "User" where username='perfuser'),'https://push.example/'||g,'p','a',now() from generate_series(1,3) g;
analyze;
