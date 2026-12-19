#!/usr/bin/env python3
"""W23-H: hierarchy-aware Java public-field matrix via javap.

arc Json.readFields (ContentParser.java L1268-1335) sets PUBLIC fields
reflectively, including inherited ones — so the compatibility matrix needs
each class's full superclass chain. Emits java-fields.json:
  { "ItemTurret": ["ammoTypes", ...all public fields up the chain...] }
"""
import json, re, subprocess, sys
JAVAP = '/home/z/mindustry-ref/jdk-21.0.13.1+2/bin/javap'
JAR = '/home/z/mindustry-ref/Mindustry-v160.8.jar'
CLASSES = """mindustry.world.Block
mindustry.ctype.UnlockableContent
mindustry.ctype.Content
mindustry.type.Item
mindustry.type.Liquid
mindustry.entities.bullet.BulletType
mindustry.entities.bullet.BasicBulletType
mindustry.world.blocks.production.GenericCrafter
mindustry.world.blocks.production.Drill
mindustry.world.blocks.production.Separator
mindustry.world.blocks.production.Pump
mindustry.world.blocks.production.SolidPump
mindustry.world.blocks.production.BeamDrill
mindustry.world.blocks.production.BurstDrill
mindustry.world.blocks.production.WallCrafter
mindustry.world.blocks.production.HeatCrafter
mindustry.world.blocks.production.AttributeCrafter
mindustry.world.blocks.production.Incinerator
mindustry.world.blocks.production.ItemIncinerator
mindustry.world.blocks.production.Fracker
mindustry.world.blocks.liquid.Pump
mindustry.world.blocks.liquid.LiquidBlock
mindustry.world.blocks.liquid.Conduit
mindustry.world.blocks.liquid.ArmoredConduit
mindustry.world.blocks.liquid.LiquidRouter
mindustry.world.blocks.liquid.LiquidJunction
mindustry.world.blocks.liquid.LiquidBridge
mindustry.world.blocks.power.ConsumeGenerator
mindustry.world.blocks.power.ThermalGenerator
mindustry.world.blocks.power.SolarGenerator
mindustry.world.blocks.power.NuclearReactor
mindustry.world.blocks.power.ImpactReactor
mindustry.world.blocks.power.VariableReactor
mindustry.world.blocks.power.PowerNode
mindustry.world.blocks.power.LongPowerNode
mindustry.world.blocks.power.Battery
mindustry.world.blocks.power.LightBlock
mindustry.world.blocks.power.PowerDiode
mindustry.world.blocks.power.BeamNode
mindustry.world.blocks.defense.Wall
mindustry.world.blocks.defense.Door
mindustry.world.blocks.defense.AutoDoor
mindustry.world.blocks.defense.MendProjector
mindustry.world.blocks.defense.OverdriveProjector
mindustry.world.blocks.defense.ForceProjector
mindustry.world.blocks.defense.RegenProjector
mindustry.world.blocks.defense.ShockMine
mindustry.world.blocks.defense.Radar
mindustry.world.blocks.defense.ShieldWall
mindustry.world.blocks.defense.BaseShield
mindustry.world.blocks.defense.ShockwaveTower
mindustry.world.blocks.defense.turrets.ItemTurret
mindustry.world.blocks.defense.turrets.PowerTurret
mindustry.world.blocks.defense.turrets.LaserTurret
mindustry.world.blocks.defense.turrets.LiquidTurret
mindustry.world.blocks.defense.turrets.ContinuousTurret
mindustry.world.blocks.defense.turrets.ContinuousLiquidTurret
mindustry.world.blocks.defense.turrets.Turret
mindustry.world.blocks.defense.turrets.ReloadTurret
mindustry.world.blocks.defense.turrets.BaseTurret
mindustry.world.blocks.defense.turrets.TractorBeamTurret
mindustry.world.blocks.defense.turrets.PointDefenseTurret
mindustry.world.blocks.distribution.Conveyor
mindustry.world.blocks.distribution.ArmoredConveyor
mindustry.world.blocks.distribution.StackConveyor
mindustry.world.blocks.distribution.Junction
mindustry.world.blocks.distribution.Router
mindustry.world.blocks.distribution.Sorter
mindustry.world.blocks.distribution.OverflowGate
mindustry.world.blocks.distribution.ItemBridge
mindustry.world.blocks.distribution.BufferedItemBridge
mindustry.world.blocks.distribution.Duct
mindustry.world.blocks.distribution.DuctRouter
mindustry.world.blocks.distribution.DuctBridge
mindustry.world.blocks.distribution.DuctJunction
mindustry.world.blocks.distribution.MassDriver
mindustry.world.blocks.distribution.DirectionBridge
mindustry.world.blocks.distribution.OverflowDuct
mindustry.world.blocks.distribution.DirectionalUnloader
mindustry.world.blocks.storage.StorageBlock
mindustry.world.blocks.storage.CoreBlock
mindustry.world.blocks.storage.Unloader
mindustry.world.blocks.units.UnitFactory
mindustry.world.blocks.units.Reconstructor
mindustry.world.blocks.units.UnitAssembler
mindustry.world.blocks.units.UnitAssemblerModule
mindustry.world.blocks.units.RepairTower
mindustry.world.blocks.units.RepairTurret
mindustry.world.blocks.units.UnitCargoLoader
mindustry.world.blocks.units.UnitCargoUnloadPoint
mindustry.world.blocks.payloads.PayloadConveyor
mindustry.world.blocks.payloads.PayloadRouter
mindustry.world.blocks.payloads.PayloadDeconstructor
mindustry.world.blocks.payloads.PayloadMassDriver
mindustry.world.blocks.payloads.Constructor
mindustry.world.blocks.heat.HeatProducer
mindustry.world.blocks.heat.HeatConductor
mindustry.world.blocks.logic.LogicBlock
mindustry.world.blocks.logic.MemoryBlock
mindustry.world.blocks.logic.MessageBlock
mindustry.world.blocks.logic.SwitchBlock
mindustry.world.blocks.logic.LogicDisplay
mindustry.world.blocks.logic.CanvasBlock
mindustry.world.blocks.environment.Floor
mindustry.world.blocks.environment.StaticWall
mindustry.world.blocks.environment.OreBlock
mindustry.world.blocks.environment.Prop
mindustry.world.blocks.environment.TallBlock
mindustry.world.blocks.environment.TreeBlock
mindustry.world.blocks.environment.SteamVent
mindustry.world.blocks.environment.OverlayFloor
mindustry.world.blocks.environment.ShallowLiquid
mindustry.world.blocks.environment.SeaBush
mindustry.world.blocks.environment.Seaweed
mindustry.world.blocks.sandbox.ItemSource
mindustry.world.blocks.sandbox.LiquidSource
mindustry.world.blocks.sandbox.ItemVoid
mindustry.world.blocks.sandbox.LiquidVoid
mindustry.world.blocks.sandbox.PowerSource
mindustry.world.blocks.sandbox.PowerVoid
mindustry.world.blocks.campaign.LaunchPad
mindustry.world.blocks.campaign.Accelerator
mindustry.world.blocks.campaign.LandingPad
mindustry.world.blocks.legacy.LegacyBlock
mindustry.type.Item
mindustry.type.UnitType
mindustry.type.StatusEffect
mindustry.world.blocks.production.HeatProducer
mindustry.world.blocks.heat.HeatBlock
mindustry.world.blocks.heat.HeatConsumer
mindustry.world.blocks.production.SingleBlockProducer
mindustry.world.blocks.production.WallCrafter
mindustry.world.blocks.power.PowerGenerator
mindustry.world.blocks.power.PowerDistributor
mindustry.world.blocks.power.PowerBlock
mindustry.world.blocks.production.AttributeCrafter""".split()

cache: dict[str, list[str]] = {}

def javap(cls: str):
    if cls in cache: return cache[cls]
    try:
        out = subprocess.run([JAVAP, '-cp', JAR, cls], capture_output=True, text=True, timeout=30).stdout
    except Exception:
        cache[cls] = []
        return []
    if not out:
        cache[cls] = []
        return []
    lines = out.splitlines()
    header = lines[1] if len(lines) > 1 else lines[0] if lines else ''
    m = re.search(r'extends\s+([\w.$]+)', header)
    superclass = m.group(1) if m else None
    fields = []
    for line in lines:
        mm = re.match(r'\s+public\s+(?!class)(.+?)\s+(\w+)\s*(?:=|;)', line)
        if mm and '(' not in line:
            fields.append(mm.group(2))
    cache[cls] = fields
    # walk superclass (within the jar) for inherited public fields
    if superclass and superclass.startswith(('mindustry.', 'arc.')) and superclass not in ('java.lang.Object',):
        try:
            javap(superclass)
            fields.extend(cache.get(superclass, []))
        except Exception:
            pass
    return fields

result = {}
for cls in CLASSES:
    simple = cls.split('.')[-1]
    fields = sorted(set(javap(cls)))
    if fields:
        result[simple] = fields

# also: common superclasses discovered (PowerGenerator etc.) end up in cache
for cls, fields in cache.items():
    simple = cls.split('.')[-1]
    if fields and simple not in result:
        result[simple] = sorted(set(fields))

with open('java-fields.json', 'w') as f:
    json.dump(result, f, indent=1)
print('classes:', len(result))
print('ItemTurret fields:', len(result.get('ItemTurret', [])), 'Block:', len(result.get('Block', [])))
