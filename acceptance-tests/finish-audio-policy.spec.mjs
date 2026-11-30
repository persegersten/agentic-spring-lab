import { expect, test } from '@playwright/test'
import { createFinishAudio } from '../frontend/src/presentation/finishAudio.ts'
import { createAudioController } from '../frontend/src/presentation/audioController.ts'

const running = (extra={}) => ({gameId:'game',status:'RUNNING',recoveryEpoch:0,hasWinners:false,settled:true,visible:true,...extra})
const finished = (extra={}) => running({status:'FINISHED',hasWinners:true,...extra})

test('winning finishes select victory for any observer; winnerless finishes select only completion',()=>{
  for(const hasWinners of [true,false]){
    const finish=createFinishAudio()
    expect(finish.observe(running())).toBeNull()
    expect(finish.observe(finished({hasWinners}))).toBe(hasWinners?'victory':'complete')
    for(let i=0;i<300;i++)expect(finish.observe(finished({hasWinners}))).toBeNull()
  }
})

test('live finish waits for visual settling without re-offering the cue afterwards',()=>{
  const finish=createFinishAudio();finish.observe(running())
  expect(finish.observe(finished({settled:false}))).toBeNull()
  expect(finish.observe(finished({settled:false}))).toBeNull()
  expect(finish.observe(finished())).toBe('victory')
  expect(finish.observe(finished())).toBeNull()
})

test('initial and recovered finishes are historical, including recovery while final playback is pending',()=>{
  for(const mode of ['initial','recovered','pending']){
    const finish=createFinishAudio()
    if(mode!=='initial')finish.observe(running())
    if(mode==='pending')finish.observe(finished({settled:false}))
    const state=finished({recoveryEpoch:mode==='initial'?0:1})
    expect(finish.observe(state)).toBeNull()
    expect(finish.observe(state)).toBeNull()
  }
})

test('recovery to a running game allows its subsequent live finish, while changing games discards a pending finish',()=>{
  const finish=createFinishAudio();finish.observe(running());finish.observe(running({recoveryEpoch:1}))
  expect(finish.observe(finished({recoveryEpoch:1}))).toBe('victory')
  finish.observe(running({gameId:'second'}));finish.observe(finished({gameId:'second',settled:false}))
  expect(finish.observe(finished({gameId:'third'}))).toBeNull()
  finish.observe(running({gameId:'fourth'}))
  expect(finish.observe(finished({gameId:'fourth'}))).toBe('victory')
})

test('visibility changes and teardown cancellation discard pending finishes permanently',()=>{
  for(const end of ['hidden-boundary','hidden-pending','cancel','lobby']){
    const finish=createFinishAudio();finish.observe(running())
    finish.observe(finished({settled:false,visible:end!=='hidden-boundary'}))
    if(end==='hidden-pending')finish.observe(finished({settled:false,visible:false}))
    if(end==='cancel')finish.cancel()
    if(end==='lobby')finish.observe(running({status:'WAITING_FOR_PLAYERS'}))
    expect(finish.observe(finished())).toBeNull()
  }
})

test('muted, zero-volume and unavailable finish effects expire even after unrelated cues evict controller IDs',()=>{
  for(const blocked of ['mute','zero','locked']){
    const finish=createFinishAudio(),played=[]
    let ready=blocked!=='locked'
    const controller=createAudioController({ready:()=>ready,play(cue){played.push(cue);return {stop(){},setVolume(){}}}})
    controller.configure({muted:blocked==='mute',volume:blocked==='zero'?0:.5})
    finish.observe(running())
    const cue=finish.observe(finished());controller.play(cue,'game:finished')
    expect(played).toEqual([])
    ready=true;controller.configure({muted:false,volume:.5})
    for(let i=0;i<300;i++)controller.play('tick',`tick:${i}`)
    const repeat=finish.observe(finished())
    if(repeat)controller.play(repeat,'game:finished')
    expect(played).not.toContain('victory');expect(played).not.toContain('complete')
  }
})
