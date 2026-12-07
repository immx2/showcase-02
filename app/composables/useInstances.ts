import { seedInstances, sledDiskPct, nominalLoad, type Instance, type InstanceState, type SledUsage } from '~/data/analytics'

export interface LogEvent {
  time: string
  message: string
  level: 'info' | 'warning' | 'error'
}

const STOP_MS = 2500
const BOOT_MS = 4000

// Non-reactive timer handles for in-flight transitions, keyed by instance id (client-only)
const transitions = new Map<string, ReturnType<typeof setTimeout>>()

/** Live instance fleet. Lifecycle actions are simulated; everything derived from state follows. */
export function useInstances() {
  const instances = useState<Instance[]>('instances', () => seedInstances.map(i => ({ ...i })))
  const events = useState<Record<string, LogEvent[]>>('instances.events', () => ({}))
  const { addToast } = useToast()

  // Capacity-weighted load of the instances placed on each sled
  const sledUsage = computed<SledUsage[]>(() =>
    Object.entries(sledDiskPct).map(([sled, diskPct]) => {
      let cpu = 0, cpuCount = 0, mem = 0, memGiB = 0
      for (const i of instances.value) {
        if (i.sledId !== sled) continue
        cpu += i.cpuPct * i.cpuCount
        cpuCount += i.cpuCount
        mem += i.memPct * i.memGiB
        memGiB += i.memGiB
      }
      return {
        sled,
        cpuPct: cpuCount ? Math.round(cpu / cpuCount) : 0,
        memPct: memGiB ? Math.round(mem / memGiB) : 0,
        diskPct,
      }
    }),
  )

  const find = (id: string) => instances.value.find(i => i.id === id)

  function log(id: string, message: string, level: LogEvent['level'] = 'info') {
    events.value[id] = [{ time: 'just now', message, level }, ...(events.value[id] ?? [])]
  }

  function setState(inst: Instance, state: InstanceState) {
    inst.state = state
    if (state === 'running') {
      const load = nominalLoad(inst.id)
      inst.cpuPct = load.cpu
      inst.memPct = load.mem
    }
    else {
      inst.cpuPct = 0
      inst.memPct = 0
    }
    if (state === 'starting') inst.uptime = '0d 0h'
    if (state === 'stopped') inst.uptime = '—'
  }

  function after(id: string, ms: number, run: () => void) {
    clearTimeout(transitions.get(id))
    transitions.set(id, setTimeout(run, ms))
  }

  function boot(inst: Instance) {
    setState(inst, 'starting')
    log(inst.id, 'Boot sequence initiated')
    after(inst.id, BOOT_MS, () => {
      setState(inst, 'running')
      log(inst.id, 'Health checks passed — instance running')
      addToast(`${inst.name} is running`, 'success')
    })
  }

  function shutDown(inst: Instance, then: () => void) {
    setState(inst, 'stopping')
    log(inst.id, 'Graceful shutdown requested')
    after(inst.id, STOP_MS, then)
  }

  function start(id: string) {
    const inst = find(id)
    if (inst) boot(inst)
  }

  function stop(id: string) {
    const inst = find(id)
    if (!inst) return
    shutDown(inst, () => {
      setState(inst, 'stopped')
      log(inst.id, 'Instance stopped')
      addToast(`${inst.name} stopped`, 'info')
    })
  }

  function reboot(id: string) {
    const inst = find(id)
    if (inst) shutDown(inst, () => boot(inst))
  }

  return { instances, events, sledUsage, start, stop, reboot }
}
