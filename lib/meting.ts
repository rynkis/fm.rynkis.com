import crypto from 'crypto'

type AnyObj = Record<string, any>

interface Api {
  method: 'GET' | 'POST'
  url: string
  body?: any
  encode?: 'netease_eapi'
  decode?: 'netease_url' | 'netease_lyric' | 'tencent_url' | 'tencent_lyric'
  format?: string
}

interface Proxy {
  host: string
  port: number
  auth?: {
    username: string
    password: string
  }
}

const NETEASE_EAPI_KEY = Buffer.from('e82ckenh8dichen8', 'utf8')
const NETEASE_MAGIC = '3go8&$8*3*3h0k(2)2'

const TENCENT_URL_TYPES: Array<[string, number, string, string]> = [
  ['size_flac', 999, 'F000', 'flac'],
  ['size_320mp3', 320, 'M800', 'mp3'],
  ['size_192aac', 192, 'C600', 'm4a'],
  ['size_128mp3', 128, 'M500', 'mp3'],
  ['size_96aac', 96, 'C400', 'm4a'],
  ['size_48aac', 48, 'C200', 'm4a'],
  ['size_24aac', 24, 'C100', 'm4a']
]

class Meting {
  VERSION: string = '1.6.2'

  server: string = 'netease'
  formatVal: boolean = false
  header: Record<string, string> = {}
  temp: AnyObj = {}
  proxyVal: Proxy | null = null
  raw: string = ''
  status: string = ''
  error: string | null = null

  constructor(server: string = 'netease') {
    this.site(server)
  }

  site(value: string) {
    this.server = value === 'tencent' ? 'tencent' : 'netease'
    this.header =
      this.server === 'tencent' ? this.tencentHeaders() : this.neteaseHeaders()
    return this
  }

  cookie(value: string) {
    this.header['Cookie'] = value
    return this
  }

  format(value: boolean = true) {
    this.formatVal = value
    return this
  }

  proxy(value: Proxy) {
    this.proxyVal = value
    return this
  }

  search(keyword: string, option: AnyObj = {}) {
    const api: Api =
      this.server === 'tencent'
        ? {
            method: 'GET',
            url: 'https://c.y.qq.com/soso/fcgi-bin/search_for_qq_cp',
            body: {
              format: 'json',
              p: option.page || 1,
              n: option.limit || 30,
              w: keyword
            },
            format: 'data.song.list'
          }
        : {
            method: 'POST',
            url: 'http://music.163.com/api/cloudsearch/pc',
            body: {
              s: keyword,
              type: option.type || 1,
              limit: option.limit || 30,
              total: 'true',
              offset: option.page && option.limit ? (option.page - 1) * option.limit : 0
            },
            encode: 'netease_eapi',
            format: 'result.songs'
          }
    return this.exec(api)
  }

  song(id: string) {
    const api: Api =
      this.server === 'tencent'
        ? {
            method: 'GET',
            url: 'https://c.y.qq.com/v8/fcg-bin/fcg_play_single_song.fcg',
            body: { songmid: id, platform: 'yqq', format: 'json' },
            format: 'data'
          }
        : {
            method: 'POST',
            url: 'http://music.163.com/api/v3/song/detail/',
            body: { c: `[{"id":${id},"v":0}]` },
            encode: 'netease_eapi',
            format: 'songs'
          }
    return this.exec(api)
  }

  album(id: string) {
    const api: Api =
      this.server === 'tencent'
        ? {
            method: 'GET',
            url: 'https://c.y.qq.com/v8/fcg-bin/fcg_v8_album_detail_cp.fcg',
            body: { albummid: id, platform: 'mac', format: 'json', newsong: 1 },
            format: 'data.getSongInfo'
          }
        : {
            method: 'POST',
            url: `http://music.163.com/api/v1/album/${id}`,
            body: {
              total: 'true',
              offset: '0',
              id,
              limit: '1000',
              ext: 'true',
              private_cloud: 'true'
            },
            encode: 'netease_eapi',
            format: 'songs'
          }
    return this.exec(api)
  }

  artist(id: string, limit: number = 50) {
    const api: Api =
      this.server === 'tencent'
        ? {
            method: 'GET',
            url: 'https://c.y.qq.com/v8/fcg-bin/fcg_v8_singer_track_cp.fcg',
            body: {
              singermid: id,
              begin: 0,
              num: limit,
              order: 'listen',
              platform: 'mac',
              newsong: 1
            },
            format: 'data.list'
          }
        : {
            method: 'POST',
            url: `http://music.163.com/api/v1/artist/${id}`,
            body: { ext: 'true', private_cloud: 'true', top: limit, id },
            encode: 'netease_eapi',
            format: 'hotSongs'
          }
    return this.exec(api)
  }

  playlist(id: string) {
    const api: Api =
      this.server === 'tencent'
        ? {
            method: 'GET',
            url: 'https://c.y.qq.com/v8/fcg-bin/fcg_v8_playlist_cp.fcg',
            body: { id, format: 'json', newsong: 1, platform: 'jqspaframe.json' },
            format: 'data.cdlist.0.songlist'
          }
        : {
            method: 'POST',
            url: 'http://music.163.com/api/v6/playlist/detail',
            body: { s: '0', id, n: '1000', t: '0' },
            encode: 'netease_eapi',
            format: 'playlist.tracks'
          }
    return this.exec(api)
  }

  url(id: string, br: number = 320) {
    this.temp.br = br
    const api: Api =
      this.server === 'tencent'
        ? {
            method: 'GET',
            url: 'https://c.y.qq.com/v8/fcg-bin/fcg_play_single_song.fcg',
            body: { songmid: id, platform: 'yqq', format: 'json' },
            decode: 'tencent_url'
          }
        : {
            method: 'POST',
            url: 'http://music.163.com/api/song/enhance/player/url',
            body: { ids: [id], br: br * 1000 },
            encode: 'netease_eapi',
            decode: 'netease_url'
          }
    return this.exec(api)
  }

  lyric(id: string) {
    const api: Api =
      this.server === 'tencent'
        ? {
            method: 'GET',
            url: 'https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg',
            body: { songmid: id, g_tk: '5381' },
            decode: 'tencent_lyric'
          }
        : {
            method: 'POST',
            url: 'http://music.163.com/api/song/lyric',
            body: { id, os: 'linux', lv: -1, kv: -1, tv: -1 },
            encode: 'netease_eapi',
            decode: 'netease_lyric'
          }
    return this.exec(api)
  }

  async pic(id: string, size: number = 300) {
    const url =
      this.server === 'tencent'
        ? `https://y.gtimg.cn/music/photo_new/T002R${size}x${size}M000${id}.jpg?max_age=2592000`
        : `https://p3.music.126.net/${this.encryptId(id)}/${id}.jpg?param=${size}y${size}`
    return { url }
  }

  private async exec(api: Api): Promise<any> {
    if (api.encode === 'netease_eapi') api = this.eapiEncrypt(api)

    const text = await this.request(api)

    if (!this.formatVal) return this.safeParse(text)

    let data: any = text
    if (api.decode === 'netease_url') data = this.neteaseUrlDecode(text)
    else if (api.decode === 'netease_lyric') data = this.neteaseLyricDecode(text)
    else if (api.decode === 'tencent_url') data = await this.tencentUrlDecode(text)
    else if (api.decode === 'tencent_lyric') data = this.tencentLyricDecode(text)

    if (api.format !== undefined) data = this.clean(data, api.format)
    return data
  }

  private async request(api: Api): Promise<string> {
    const headers: Record<string, string> = { ...this.header }
    let url = api.url
    let body: string | undefined

    if (api.method === 'GET') {
      if (api.body) {
        const qs = new URLSearchParams(api.body as Record<string, string>).toString()
        url += (url.includes('?') ? '&' : '?') + qs
      }
    } else if (api.body !== undefined && api.body !== null) {
      body =
        typeof api.body === 'string'
          ? api.body
          : new URLSearchParams(api.body as Record<string, string>).toString()
    }

    let lastError = ''
    for (let attempt = 0; attempt <= 3; attempt++) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 20000)
      try {
        const res = await fetch(url, {
          method: api.method,
          headers,
          body,
          signal: controller.signal
        })
        clearTimeout(timer)
        this.status = String(res.status)
        const text = await res.text()
        this.raw = text
        this.error = null
        return text
      } catch (e: any) {
        clearTimeout(timer)
        lastError = e?.message || String(e)
        if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    }
    this.error = lastError
    return ''
  }

  private safeParse(text: string) {
    try {
      return JSON.parse(text)
    } catch {
      return text
    }
  }

  private clean(text: string, rule: string) {
    let data: any = this.safeParse(text)
    if (rule) data = this.pickup(data, rule)
    if (!Array.isArray(data)) {
      data = data && typeof data === 'object' ? [data] : []
    }
    return data.map((item: any) => this.formatSong(item))
  }

  private pickup(data: any, rule: string) {
    let current = data
    for (const key of rule.split('.')) {
      if (current == null) return undefined
      current = current[key]
    }
    return current
  }

  private formatSong(data: any) {
    return this.server === 'tencent'
      ? this.formatTencent(data)
      : this.formatNetease(data)
  }

  private formatNetease(data: any) {
    const result: AnyObj = {
      id: data.id,
      name: data.name,
      artist: [] as string[],
      album: data.al?.name,
      pic_id: data.al?.pic_str || data.al?.pic,
      url_id: data.id,
      lyric_id: data.id,
      source: 'netease'
    }
    if (data.al?.picUrl) {
      const match = /\/(\d+)\./.exec(data.al.picUrl)
      if (match) result.pic_id = match[1]
    }
    for (const vo of data.ar || []) result.artist.push(vo.name)
    return result
  }

  private formatTencent(data: any) {
    if (data.musicData) data = data.musicData
    const id = data.songmid || data.mid
    const album =
      data.album && data.album.title !== undefined
        ? data.album.title
        : data.albumname || ''
    const result: AnyObj = {
      id,
      name: data.songname || data.name,
      artist: [] as string[],
      album: String(album || '').trim(),
      pic_id: (data.album && data.album.mid) || data.albummid,
      url_id: id,
      lyric_id: id,
      source: 'tencent'
    }
    for (const vo of data.singer || []) result.artist.push(vo.name)
    return result
  }

  private eapiEncrypt(api: Api): Api {
    const payload = JSON.stringify(api.body)
    const path = api.url.replace(/https?:\/\/[^/]+/, '')
    const digest = crypto
      .createHash('md5')
      .update(`nobody${path}use${payload}md5forencrypt`)
      .digest('hex')
    const data = `${path}-36cd479b6b5-${payload}-36cd479b6b5-${digest}`
    const cipher = crypto.createCipheriv('aes-128-ecb', NETEASE_EAPI_KEY, null)
    let encrypted = cipher.update(data, 'utf8', 'hex')
    encrypted += cipher.final('hex')
    return {
      ...api,
      url: api.url.replace('/api/', '/eapi/'),
      body: { params: encrypted.toUpperCase() },
      encode: undefined
    }
  }

  private encryptId(id: string) {
    const magic = NETEASE_MAGIC.split('')
    const songId = String(id).split('')
    for (let i = 0; i < songId.length; i++) {
      songId[i] = String.fromCharCode(
        songId[i].charCodeAt(0) ^ magic[i % magic.length].charCodeAt(0)
      )
    }
    return crypto
      .createHash('md5')
      .update(songId.join(''))
      .digest('base64')
      .replace(/\//g, '_')
      .replace(/\+/g, '-')
  }

  private neteaseUrlDecode(text: string) {
    const e = this.safeParse(text)
    const d = e?.data?.[0] || {}
    if (d.uf?.url) d.url = d.uf.url
    return d.url
      ? { url: d.url, size: d.size, br: d.br / 1000 }
      : { url: '', size: 0, br: -1 }
  }

  private neteaseLyricDecode(text: string) {
    const e = this.safeParse(text)
    return {
      lyric: e?.lrc?.lyric || '',
      tlyric: e?.tlyric?.lyric || ''
    }
  }

  private async tencentUrlDecode(text: string) {
    const e = this.safeParse(text)
    const song = e?.data?.[0]
    if (!song) return { url: '', size: 0, br: -1 }

    const guid = Math.floor(1e10 * Math.random())
    let uin = '0'
    const matched = this.header['Cookie'] && this.header['Cookie'].match(/uin=(\d+)/)
    if (matched) uin = matched[1]

    const payload: AnyObj = {
      req_0: {
        module: 'vkey.GetVkeyServer',
        method: 'CgiGetVkey',
        param: {
          guid: String(guid),
          songmid: [] as string[],
          filename: [] as string[],
          songtype: [] as any[],
          uin,
          loginflag: 1,
          platform: '20'
        }
      }
    }
    for (const [key, , prefix, ext] of TENCENT_URL_TYPES) {
      payload.req_0.param.songmid.push(song.mid)
      payload.req_0.param.filename.push(`${prefix}${song.file?.media_mid}.${ext}`)
      payload.req_0.param.songtype.push(song.type)
    }

    const api: Api = {
      method: 'GET',
      url: 'https://u.y.qq.com/cgi-bin/musicu.fcg',
      body: {
        format: 'json',
        platform: 'yqq.json',
        needNewCode: 0,
        data: JSON.stringify(payload)
      }
    }
    const response = this.safeParse(await this.request(api))
    const vkeys = response?.req_0?.data?.midurlinfo || []
    for (let i = 0; i < TENCENT_URL_TYPES.length; i++) {
      const [key, br] = TENCENT_URL_TYPES[i]
      if (song.file?.[key] && br <= this.temp.br && vkeys[i] && !vkeys[i].vkey) {
        return {
          url: response.req_0.data.sip[0] + vkeys[i].purl,
          size: song.file[key],
          br
        }
      }
    }
    return { url: '', size: 0, br: -1 }
  }

  private decodeHtmlEntities(text: string) {
    const map: Record<string, string> = {
      '&amp;': '&',
      '&lt;': '<',
      '&gt;': '>',
      '&quot;': '"',
      '&apos;': "'",
      '&#39;': "'",
      '&nbsp;': ' '
    }
    let output = text
    for (const [entity, char] of Object.entries(map)) {
      output = output.split(entity).join(char)
    }
    output = output.replace(/&#(\d+);/g, (_, d) => String.fromCharCode(parseInt(d, 10)))
    output = output.replace(/&#x([0-9a-fA-F]+);/g, (_, h) =>
      String.fromCharCode(parseInt(h, 16))
    )
    return output
  }

  private tencentLyricDecode(text: string) {
    const json = text.substring(18, text.length - 1)
    const obj = this.safeParse(json) || {}
    return {
      lyric: obj.lyric
        ? this.decodeHtmlEntities(Buffer.from(obj.lyric, 'base64').toString())
        : '',
      tlyric: obj.trans
        ? this.decodeHtmlEntities(Buffer.from(obj.trans, 'base64').toString())
        : ''
    }
  }

  private neteaseHeaders(): Record<string, string> {
    const deviceId = crypto.randomBytes(16).toString('hex').toUpperCase()
    const requestId = `${Date.now()}_${Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, '0')}`
    const cookie = [
      'osver=' + 'android',
      'appver=' + '8.7.01',
      'os=' + 'android',
      'deviceId=' + deviceId,
      'channel=' + 'netease',
      'requestId=' + requestId,
      '__remember_me=' + 'true'
    ].join('; ')
    return {
      Referer: 'music.163.com',
      Cookie: cookie,
      'User-Agent':
        'Mozilla/5.0 (Linux; Android 11; M2007J3SC Build/RKQ1.200826.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/77.0.3865.120 MQQBrowser/6.2 TBS/045714 Mobile Safari/537.36 NeteaseMusic/8.7.01',
      Accept: '*/*',
      'Accept-Language': 'zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7',
      Connection: 'keep-alive',
      'Content-Type': 'application/x-www-form-urlencoded'
    }
  }

  private tencentHeaders(): Record<string, string> {
    const cookie = [
      'pgv_pvi=' + '22038528',
      'pgv_si=' + 's3156287488',
      'pgv_pvid=' + '5535248600',
      'yplayer_open=' + '1',
      'ts_last=' + 'y.qq.com/portal/player.html',
      'ts_uid=' + '4847550686',
      'yq_index=' + '0',
      'qqmusic_fromtag=' + '66',
      'player_exist=' + '1'
    ].join('; ')
    return {
      Referer: 'http://y.qq.com',
      Cookie: cookie,
      'User-Agent':
        'QQ%E9%9F%B3%E4%B9%90/54409 CFNetwork/901.1 Darwin/17.6.0 (x86_64)',
      Accept: '*/*',
      'Accept-Language': 'zh-CN,zh;q=0.8,gl;q=0.6,zh-TW;q=0.4',
      Connection: 'keep-alive',
      'Content-Type': 'application/x-www-form-urlencoded'
    }
  }
}

export default Meting
