export function parseEmbeddedTags(buffer, fileName = '') {
  const bytes = new Uint8Array(buffer), view = new DataView(buffer);
  const decoder = new TextDecoder('utf-8');
  const result = {};
  const clean = value => String(value || '').replace(/\0/g, '').trim();
  const readText = (start, end) => clean(decoder.decode(bytes.slice(start, end)));
  // ID3v2 tags (MP3)
  if (bytes.length > 10 && String.fromCharCode(...bytes.slice(0,3)) === 'ID3') {
    const size = ((bytes[6]&127)<<21)|((bytes[7]&127)<<14)|((bytes[8]&127)<<7)|(bytes[9]&127);
    let offset = 10, limit = Math.min(bytes.length, 10 + size);
    while (offset + 10 <= limit) {
      const id = String.fromCharCode(...bytes.slice(offset, offset+4));
      const length = view.getUint32(offset+4);
      if (!id.trim() || length <= 0 || offset + 10 + length > limit) break;
      const data = bytes.slice(offset+10, offset+10+length);
      if (id === 'TIT2' || id === 'TPE1' || id === 'TALB') {
        const encoding = data[0], body = data.slice(1);
        let text;
        try { text = encoding === 0 || encoding === 3 ? new TextDecoder(encoding === 0 ? 'iso-8859-1' : 'utf-8').decode(body) : new TextDecoder('utf-16').decode(body); } catch { text = ''; }
        result[id === 'TIT2' ? 'title' : id === 'TPE1' ? 'artist' : 'album'] = clean(text);
      }
      offset += 10 + length;
    }
  }
  // FLAC Vorbis comments
  if (bytes.length > 8 && String.fromCharCode(...bytes.slice(0,4)) === 'fLaC') {
    let offset = 4;
    while (offset + 4 <= bytes.length) {
      const header = bytes[offset], length = ((bytes[offset+1]<<16)|(bytes[offset+2]<<8)|bytes[offset+3]);
      const type = header & 127, start = offset + 4, end = Math.min(bytes.length, start + length);
      if (type === 4 && start + 8 < end) {
        let p = start, vendor = view.getUint32(p,true); p += 4 + vendor;
        const count = view.getUint32(p,true); p += 4;
        for (let n=0; n<count && p+4<=end; n++) {
          const size = view.getUint32(p,true); p += 4;
          const pair = readText(p, Math.min(end,p+size)); p += size;
          const split = pair.indexOf('=');
          if (split > 0) { const key=pair.slice(0,split).toLowerCase(), value=pair.slice(split+1); if(['title','artist','album'].includes(key))result[key]=value; }
        }
        break;
      }
      offset = end;
      if (header & 128) break;
    }
  }
  // WAV INFO tags
  if (bytes.length > 44 && String.fromCharCode(...bytes.slice(0,4)) === 'RIFF') {
    for (let p=12; p+8<bytes.length;) {
      const id=String.fromCharCode(...bytes.slice(p,p+4)), size=view.getUint32(p+4,true), start=p+8, end=Math.min(bytes.length,start+size);
      if (id==='LIST' && readText(start,start+4)==='INFO') {
        for(let q=start+4;q+8<end;){const key=String.fromCharCode(...bytes.slice(q,q+4)),len=view.getUint32(q+4,true),val=readText(q+8,Math.min(end,q+8+len));if(key==='INAM')result.title=val;if(key==='IART')result.artist=val;q+=8+len+(len%2);}
      }
      p=start+size+(size%2);
    }
  }
  // OGG Vorbis comments
  if (bytes.length > 32) {
    const raw = readText(0, Math.min(bytes.length, 1024*1024));
    for (const key of ['TITLE','ARTIST','ALBUM']) {
      const match = raw.match(new RegExp(key+'=([^\\0\\n\\r]+)','i'));
      if (match && !result[key.toLowerCase()]) result[key.toLowerCase()] = match[1];
    }
  }
  // MP4/M4A metadata atoms: decode the common ©nam, ©ART and ©alb data fields.
  if (bytes.length > 16 && (String.fromCharCode(...bytes.slice(4,8)) === 'ftyp' || /\.m4a$/i.test(fileName))) {
    const atomBytes = { title:[0xA9,0x6e,0x61,0x6d], artist:[0xA9,0x41,0x52,0x54], album:[0xA9,0x61,0x6c,0x62] };
    for (const [key, signature] of Object.entries(atomBytes)) {
      for (let i=0; i<=bytes.length-4; i++) {
        if (signature.every((value,index)=>bytes[i+index]===value)) {
          for (let p=i+4; p<=Math.min(bytes.length-16,i+4096); p++) {
            if (bytes[p]===100 && bytes[p+1]===97 && bytes[p+2]===116 && bytes[p+3]===97) {
              const start=p+16, end=Math.min(bytes.length,start+2048);
              result[key]=clean(decoder.decode(bytes.slice(start,end)).split(String.fromCharCode(0))[0]);
              break;
            }
          }
          break;
        }
      }
    }
  }
  const base = String(fileName).replace(/\.[^.]+$/, '');
  return { title: clean(result.title) || base, artist: clean(result.artist), album: clean(result.album) };
}
