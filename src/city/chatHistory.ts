import type { ChatLine } from '../connection.ts'

// Page by room sequence number. Keep at most four pages of DOM even in
// an all-day room. Earlier pages displace complete chunks at the far end,
// whose exact cursors remain valid while new messages arrive.
export type Page='older'|'newer'|'latest'
export class ChatHistory {
  rows:ChatLine[]=[]
  more=false
  ready=false
  unread=false
  private cursors:number[]=[]
  private missed=false
  get newer(){return this.cursors.length>0}
  get away(){return this.newer||this.missed}
  before(page:Page){
    if(page==='older')return this.rows[0]?.n
    if(page==='newer')return this.cursors.at(-1)
    return undefined
  }
  load(page:Page,messages:ChatLine[],more:boolean){
    if(page==='latest'){
      this.rows=messages.slice()
      this.cursors=[]
      this.missed=this.unread=false
      this.more=more
    }else if(page==='older'){
      this.rows.unshift(...messages)
      this.more=more
      if(this.rows.length>120){
        this.cursors.push(this.rows.at(-1)!.n+1)
        this.rows.splice(-30)
      }
    }else{
      this.cursors.pop()
      this.rows.push(...messages)
      if(this.rows.length>120){
        this.rows.splice(0,this.rows.length-120)
        this.more=true
      }
    }
    this.ready=true
  }
  append(line:ChatLine,follow:boolean){
    if(!follow)this.unread=true
    if(this.away||(!follow&&this.rows.length>=120)){
      this.missed=this.unread=true
      return false
    }
    this.rows.push(line)
    if(this.rows.length>120){
      this.rows.shift()
      this.more=true
    }
    return true
  }
}
