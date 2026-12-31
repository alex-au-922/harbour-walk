// Shared by the build tool and the instanced renderer. All distances
// index the very same outfit. One texel stores one weighted vertex.
export const strideFrames=12,stillFrames=8,liftFrames=4
// One full left-to-left stride in the rig's local metres.
export const visitorStride=1.18
export const poseCount=stillFrames+strideFrames+liftFrames*2
export const joints=38,atlasWidth=1024
export const crowdFile='/city/visitors.bin'
