import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {transformMesh, weld} from '@gltf-transform/functions';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc=await io.read(process.argv[2]);
const node=doc.getRoot().listNodes()[0];
transformMesh(node.getMesh(), node.getMatrix());
node.setRotation([0,0,0,1]);
await io.write(process.argv[3],doc);
