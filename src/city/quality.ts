// One HD budget for the whole city. The limit applies to resident textures,
// not to the compressed scene bundle cached on entry.
export const graphics={label:'高清',pixels:4100000,ratio:2,near:158,items:52,base:165,mask:3024,lawn:1280,shadow:2048,msaa:4,rate:60} as const
export const handheld=matchMedia('(pointer:coarse)').matches||innerWidth<760
