# Brasilis — Módulo Foundry VTT (PF2e Remaster)

Módulo unificado para **Foundry VTT (v13–v14)** e sistema **Pathfinder 2e (Remaster / v7–v8+)** contendo todos os conteúdos homebrew prontos do cenário de RPG **Brasilis**, organizados em **5 compêndios nativos (LevelDB)** agrupados na pasta **Brasilis**.

## Compêndios incluídos

Todos os compêndios aparecem na aba **Compêndios** dentro da pasta **`Brasilis`** (e também ficam disponíveis no **Compendium Browser** do PF2e):

1. **Brasilis: Ancestries & Heritages** (`brasilis.ancestries-and-heritages`) — *6 itens*
   - **Ancestralidade:** *Dustbound* (com escolha automatizada de *Nature of the Vow* — Void-Sustained ou Ash-Sustained).
   - **Heranças (5):** *Bonecaster*, *Flint-Warrior*, *Wind-Walker*, *Hearth-Keeper* e *High-Peak Mallqui*.
2. **Brasilis: Archetypes & Subclasses** (`brasilis.class-options`) — *13 itens*
   - **Arquétipos e Subclasses (4):** *Kinetic Knight* (Class Archetype — Nível 1), *Choir* (Oracle Mystery), *Bloodline: Nanite* e *Bloodline: Starsoul* (Sorcerer Bloodlines).
   - **Atividades e Ações (4):** *Manifest Blade*, *Shape & Attune*, *Chaining Strike* e *Sever Spirit*.
   - **Efeitos e Maldições (5):** *Curse: Dissolution of the Self* (nativo com condição `cursebound`), *Effect: Weapon Infusion (Kinetic Knight)* (somente corpo a corpo, dura até o início do próximo turno), *Effect: Blood Magic (Nanite)*, *Effect: Blood Magic (Starsoul)* e *Effect: Unleash the Black Blade*.
3. **Brasilis: Feats** (`brasilis.feats`) — *38 itens*
   - **Kinetic Knight (7):** *Weapon Infusion (Kinetic Knight)* (versão corpo a corpo exclusiva), *Kinetic Knight Dedication*, *Kinetic Whip*, *Reactive Blade*, *Knight's Resolve*, *Blade Rush*, *Blade Whirlwind*.
   - **Bladebound (13):** *Bladebound Dedication*, *Projected Blade*, *Shifting Edge*, *Soul-Siphon*, *Advanced Bloodline Legacy*, *Weight of Chains*, *Spell-Drinking Parry*, *Two Minds, One Will*, *Soul-Cutter*, *Unleash the Black Blade*, *Autonomous Blade*, *Greater Bloodline Legacy*, *Sovereign Strike*.
   - **Choir (Oracle) (2):** *Borrowed Mastery*, *Empathic Shield*.
   - **Dustbound (Ancestry) (16):** todos os talentos de níveis 1, 5, 9, 13 e 17.
4. **Brasilis: Spells** (`brasilis.spells`) — *10 itens*
   - **Bladebound:** *Projected Blade* (Cantrip).
   - **Choir (Oracle):** *Whisper of a Thousand Hands*, *Shared Burden*, *Chord of Stillness*.
   - **Nanite (Sorcerer):** *Nanite Surge*, *Nanite Strike*, *Distributed Body*.
   - **Starsoul (Sorcerer):** *Minute Meteors*, *Aurora Borealis*, *Breach the Gulf*.
5. **Brasilis: Deities** (`brasilis.deities`) — *11 itens*
   - Todas as **11 divindades** (*Araguar, Dharun, Ghamor, Itzcal, Kishpur, Kuryphar, Medhreg, Nyrgath, Oritan, Torogai* e *Vhalun*) com símbolos PNG transparentes, intercessões divinas, avatares, notas secretas de GM (`<section class="secret">`) e vínculo automático das 99 magias no `pf2e.spells-srd`.

> **Nota:** *Primeval Apparitions* (Animist) não foi incluído nesta versão por ainda estar marcado como rascunho (*Draft*).

## Como instalar no Foundry VTT

### Opção 1 — Pelo Manifest URL (Recomendado, com atualização automática)

1. No Foundry VTT, vá em **Módulos Complementares (Add-on Modules) → Instalar Módulo (Install Module)**.
2. No campo **URL do Manifesto (Manifest URL)**, cole:
   ```text
   https://github.com/cirovisk/brasilis/releases/latest/download/module.json
   ```
3. Clique em **Instalar**. Sempre que uma nova versão for publicada no GitHub, basta clicar em **Atualizar** dentro do próprio Foundry.
4. No seu mundo **PF2e**, vá em **Configurações do Jogo → Gerenciar Módulos**, ative **Brasilis (PF2e Remaster)** e salve.
   - *Dica:* Se você tinha os módulos antigos `nacar-deities` ou `pf2e-kinetic-knight` ativados, pode desativá-los para evitar duplicidade.
5. Na primeira carga como **Mestre (GM)**, o módulo sincroniza automaticamente os UUIDs oficiais do seu sistema PF2e (magias de clérigo das 11 divindades + `Weapon Infusion`, `Shield Block`, `Diehard` e `Void Healing`) diretamente nos compêndios de **Brasilis**.

### Opção 2 — Instalação Manual (ZIP)

1. Extraia `brasilis.zip` para dentro de `<FoundryData>/Data/modules/` (verifique se `module.json` fica em `Data/modules/brasilis/module.json`).
2. Reinicie o Foundry VTT e ative **Brasilis (PF2e Remaster)** em **Gerenciar Módulos**.

## Como publicar atualizações no GitHub

Sempre que adicionar ou editar itens em `data/*.json` (ou alterar scripts/assets):

1. Faça commit das alterações em `main`:
   ```bash
   git add .
   git commit -m "Adiciona novos homebrews"
   git push origin main
   ```
2. Crie e envie uma nova tag de versão (ex.: `v1.0.1` ou `v1.1.0`):
   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```
3. O GitHub Actions recompila os compêndios LevelDB automaticamente, atualiza o `module.json`, gera o `brasilis.zip` e publica a nova Release — pronta para o botão **Atualizar** do Foundry VTT!

## Manutenção / Re-sincronização

- **Atualizar links PF2e (após atualizar o sistema PF2e):** vá em **Configurações do Jogo → Configurar Opções → Brasilis (PF2e Remaster)** e clique em **Sincronizar Agora**.
- **Via Macro / Console (`F12`):**
  ```js
  // Re-sincronizar UUIDs do PF2e sem perder edições manuais:
  await game.modules.get("brasilis").api.syncCompendiums();

  // Reconstruir todos os 5 compêndios do zero a partir dos JSONs em data/:
  await game.modules.get("brasilis").api.rebuildCompendiums();
  ```
