const moveKeys = new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','Stick'])
// Only an actual release between two presses counts. An OS repeat, switching
// windows, or a held key across chat focus must never promote a walk to a run.
export class TapRun {
  private down = new Set<string>()
  private last = ''
  private time = -Infinity
  private run = ''
  press(key:string, now:number){
    if(!moveKeys.has(key)||this.down.has(key))return
    if(key===this.last&&now>=this.time&&now-this.time<=330){
      this.run=key
      this.last=''
    }else this.last=key
    this.time=now
    this.down.add(key)
  }
  release(key:string){
    this.down.delete(key)
    if(key===this.run)this.run=''
  }
  reset(){
    this.down.clear()
    this.run=this.last=''
  }
  get running(){return !!this.run}
}
