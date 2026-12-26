# The ant

Every ant in the site and the app comes from one free 3D model:
[Ant 3D model, rigging, animated, low poly-ish](https://opengameart.org/content/ant-3d-model-rigging-animated-low-poly-ish)
by mujtaba-io, released under CC0.

1. `ant/ant.py` runs inside Blender. It gives the model a round head, big eyes, thick legs and props, and poses it for each clip.
2. `ant/pencil.py` turns every frame into a pencil drawing: hatching that follows the light, a sketchy outline and paper grain.
3. `ant/finish.py` prepares the still versions, the small walking ant and the sheet that follows the cursor.
4. `icons.py` cuts the icons from `ant/portrait.png`.

`ant/build.sh` runs steps 1 to 3 and explains what it needs.
