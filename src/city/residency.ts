// The backing image survives. Three uploads it again on the first draw after
// a long absence. A grace interval avoids thrashing at a streaming boundary.
type LocalMap={dispose():void;needsUpdate:boolean}
export function mapResidency(maps:Iterable<LocalMap>,grace=1800){
  const local=new Set(maps)
  let resident=false,until=0
  return (near:boolean,now:number)=>{
    if(near){
      resident=true
      until=now+grace
    }else if(resident&&now>=until){
      resident=false
      for(const map of local){
        map.dispose()
        map.needsUpdate=true
      }
    }
  }
}
