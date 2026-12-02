import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {program,validateFiles,validateSecurity,FLASH_SIZE,sha256} from '../core.js';
import {releases} from '../releases.js';
const manifest=JSON.parse(await readFile(new URL('../firmware/release.json',import.meta.url)));
const files=await Promise.all(manifest.files.map(async f=>({...f,data:new Uint8Array(await readFile(new URL('../firmware/'+f.name,import.meta.url)))})));
// Exact legacy partition-table metadata, not an old installable firmware package.
const legacyTable=new Uint8Array(3072).fill(0xff);
legacyTable.set(Buffer.from('aa50010200900000003000006e76730000000000000000000000000000000000aa50010000c00000002000006f74616461746100000000000000000000000000aa50010100e00000001000007068795f696e6974000000000000000000000000aa5000000000010000001800666163746f727900000000000000000000000000aa50001000001900000018006f74615f30000000000000000000000000000000aa5001810000310000000f0073746f7261676500000000000000000000000000ebebffffffffffffffffffffffffffff08a0dbf0115d45c70cf637d037d01558','hex'));
function setVersion(flash,offset,version){flash.fill(0,offset+48,offset+80);flash.set(new TextEncoder().encode(version),offset+48);}
function fixture(options={}){
 const flash=new Uint8Array(FLASH_SIZE).fill(0xff);for(const f of files)flash.set(f.data,f.offset);
 if(options.legacy)flash.set(legacyTable,0x8000);
 if(options.sourceVersion)setVersion(flash,0x10000,options.sourceVersion);
 if(options.otaVersion){flash.set(files[3].data,0x190000);setVersion(flash,0x190000,options.otaVersion);}
 flash.fill(42,0x9000,0xc000);flash.fill(23,0xe000,0xf000);flash.fill(17,0x310000,0x400000);
 let wrote=false,saved=false,macReads=0;
 const device={security:async()=>options.security||{chipId:9,flags:0,flashCryptCnt:0},capacity:async()=>options.capacity||FLASH_SIZE,mac:async()=>options.swap && macReads++?'aa:bb:cc:dd:ee:ff':'8c:bf:ea:0a:1f:30',
 read:async(a,n)=>{if(options.short&&n===FLASH_SIZE)return flash.slice(0,n-1);if(options.readFail)throw Error('read disconnected');let b=flash.slice(a,a+n);if(wrote&&options.badFirmware&&a===0x10000)b[100]^=1;if(wrote&&options.badSettings&&a===0x9000)b[0]^=1;return b;},
 write:async(fs)=>{assert.ok(saved,'must save backup before writing');wrote=true;if(options.writeFail)throw Error('write disconnected');for(const f of fs)flash.set(f.data,f.offset);}};
 const run=(targetManifest=manifest,targetFiles=files)=>program({device,files:targetFiles,manifest:targetManifest,saveBackup:async b=>{assert.equal(b.bytes.length,FLASH_SIZE);assert.equal(await sha256(b.bytes),b.sha256);if(options.saveFail)throw Error('storage full');saved=true;},stage(){}});
 return {flash,run,get wrote(){return wrote;}};
}
test('real official release bytes match all pinned SHA-256 hashes',()=>validateFiles(manifest,files));
test('legacy layout fixture matches the original table hash',async()=>assert.equal(await sha256(legacyTable),'7b4090214ba0b5940db64e2bbe31fdf7f240c3c71d4bed44c41d8ddb4627fef3'));
for(const sourceVersion of ['0.1.0','0.1.0-1','0.1.1','1.0.0','1.0.1','1.1.0'])test('upgrade/reinstall from '+sourceVersion+' preserves settings and verifies 1.1.0',async()=>{
 const board=fixture({sourceVersion,legacy:!['1.0.1','1.1.0'].includes(sourceVersion)});
 const r=await board.run();assert.ok(board.wrote);assert.equal(r.primaryVersion,sourceVersion);assert.equal(r.targetVersion,'1.1.0');assert.equal(r.awaitingPowerCycle,true);
 for(const f of files)assert.deepEqual(board.flash.slice(f.offset,f.offset+f.size),f.data);
 assert.ok(board.flash.slice(0x9000,0xc000).every(x=>x===42));assert.ok(board.flash.slice(0xe000,0xf000).every(x=>x===23));assert.ok(board.flash.slice(0x310000,0x400000).every(x=>x===17));
});
test('known 1.1.0 in secondary slot is accepted',async()=>{const board=fixture({sourceVersion:'1.0.1',otaVersion:'1.1.0'});assert.equal((await board.run()).targetVersion,'1.1.0');});
test('unknown secondary application stops before write',async()=>{const board=fixture({otaVersion:'9.9.9'});await assert.rejects(board.run(),/unsupported OTA application/);assert.equal(board.wrote,false);});
test('legacy table with invalid primary version stops before write',async()=>{const board=fixture({legacy:true,sourceVersion:'1.1.0'});await assert.rejects(board.run(),/not recognized/);assert.equal(board.wrote,false);});
for(const [name,options] of Object.entries({security:{security:{chipId:9,flags:1,flashCryptCnt:0}},encryption:{security:{chipId:9,flags:0,flashCryptCnt:1}},wrongChip:{security:{chipId:0,flags:0,flashCryptCnt:0}},capacity:{capacity:0x400000},shortBackup:{short:true},readDisconnect:{readFail:true},backupStorage:{saveFail:true},identityChange:{swap:true}}))test(name+' stops before write',async()=>{const f=fixture(options);await assert.rejects(f.run());assert.equal(f.wrote,false);});
for(const [name,offset] of [['partition layout',0x8000],['factory project',0x10050],['factory version',0x10030]])test(name+' mismatch stops before write',async()=>{const f=fixture();f.flash[offset]^=1;await assert.rejects(f.run());assert.equal(f.wrote,false);});
for(const [name,options] of Object.entries({writeDisconnect:{writeFail:true},firmwareMismatch:{badFirmware:true},settingsMismatch:{badSettings:true}}))test(name+' never reports success',async()=>{const f=fixture(options);await assert.rejects(f.run());assert.ok(f.wrote);});
test('damaged firmware package rejected',async()=>{const altered=files.map(f=>({...f,data:f.data.slice()}));altered[3].data[400]^=1;await assert.rejects(validateFiles(manifest,altered),/integrity/);});
test('modified build with self-consistent hash rejected',async()=>{const altered=files.map(f=>({...f,data:f.data.slice()}));altered[3].data[400]^=1;altered[3].sha256=await sha256(altered[3].data);await assert.rejects(validateFiles(manifest,altered),/official/);});
test('changed addresses rejected',async()=>{await assert.rejects(validateFiles(manifest,files.map((f,i)=>({...f,offset:i===1?0x10000:f.offset}))),/address/);});
test('incomplete security response rejected',()=>assert.throws(()=>validateSecurity({chipId:9,flags:0})));
test('legacy table rejected for the official target',async()=>{const wrong=files.map((f,i)=>i===1?{...f,data:legacyTable,sha256:'7b4090214ba0b5940db64e2bbe31fdf7f240c3c71d4bed44c41d8ddb4627fef3'}:f);const board=fixture();await assert.rejects(board.run(manifest,wrong),/Partition table does not match/);assert.equal(board.wrote,false);});
test('all earlier versions are rejected as install targets',async()=>{for(const version of ['0.1.0','0.1.0-1','0.1.1','1.0.0','1.0.1']){const board=fixture();await assert.rejects(board.run({...manifest,version}),/Unsupported firmware release/);assert.equal(board.wrote,false);}});
test('release registry and active firmware directory contain only 1.1.0',async()=>{
 assert.deepEqual(releases,[{id:'1.1.0',version:'1.1.0',label:'1.1.0',path:'./firmware/'}]);
 assert.deepEqual((await readdir(new URL('../firmware/',import.meta.url))).sort(),['release.json',...manifest.files.map(f=>f.name)].sort());
});
