import { env } from 'cloudflare:workers'
import { getChatGPTUser } from '../../chatgpt-auth'
import tracks from './tracks.json'
import { ranking } from './ranking.js'
export const dynamic='force-dynamic'
async function handle(request:Request){
  const user=await getChatGPTUser()
  return ranking(request,env.DB,user?.userId??null,tracks)
}
export {handle as GET,handle as POST}
