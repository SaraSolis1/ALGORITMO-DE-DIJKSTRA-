let map;
let markers = {};            // nodos
let grafo = {};              // grafo dinámico
let routes = [];             // polylines coloreadas
let aristas = [];            // polylines grises
let aristasLabels = [];      // markers de etiquetas sobre aristas
let nodeLabels = [];         // markers de etiquetas sobre nodos
let dijkstraCompleto = null;

const CITY_LAT = [14.55, 14.70];
const CITY_LNG = [-90.60, -90.50];

function initMap() {
  map = new google.maps.Map(document.getElementById("map"), {
    center: { lat: 14.6349, lng: -90.5069 },
    zoom: 12,
  });

  document.getElementById("btnAgregar").addEventListener("click", agregarArista);
  document.getElementById("btnDijkstra").addEventListener("click", generarDijkstraCompleto);
  document.getElementById("btnEncontrar").addEventListener("click", encontrarRuta);
  document.getElementById("btnLimpiar").addEventListener("click", limpiarTodo);
}

/* ---------------- AGREGAR ARISTA ---------------- */
function agregarArista() {
  const origen = (document.getElementById("inputOrigen").value || "").trim().toUpperCase();
  const destino = (document.getElementById("inputDestino").value || "").trim().toUpperCase();
  const costo = parseFloat(document.getElementById("inputCosto").value);

  if (!origen || !destino || isNaN(costo)) { alert("Ingrese Origen, Destino y Costo válido"); return; }

  [origen, destino].forEach(n => {
    if (!markers[n]) {
      const lat = CITY_LAT[0] + Math.random() * (CITY_LAT[1] - CITY_LAT[0]);
      const lng = CITY_LNG[0] + Math.random() * (CITY_LNG[1] - CITY_LNG[0]);
      const m = new google.maps.Marker({ position:{lat,lng}, map, label:n });
      markers[n] = m;
      grafo[n] = grafo[n] || {};
    }
  });

  grafo[origen][destino] = costo;
  grafo[destino][origen] = costo;

  // arista gris
  const linea = new google.maps.Polyline({
    path:[markers[origen].getPosition(), markers[destino].getPosition()],
    geodesic:true, strokeColor:"#808080", strokeOpacity:0.8, strokeWeight:2, map
  });
  aristas.push(linea);

  // etiqueta sobre la arista
  const medio = google.maps.geometry.spherical.interpolate(
    markers[origen].getPosition(), markers[destino].getPosition(), 0.5
  );
  const label = new google.maps.Marker({
    position:medio,
    map,
    label:{text:String(costo), color:"#000", fontSize:"12px", fontWeight:"700"},
    icon:{path:google.maps.SymbolPath.CIRCLE, scale:0}
  });
  aristasLabels.push(label);

  // tabla aristas con botón eliminar
  const tabla = document.getElementById("tablaAristas");
  const fila = tabla.insertRow();
  fila.insertCell(0).innerText = origen;
  fila.insertCell(1).innerText = destino;
  fila.insertCell(2).innerText = costo;

  const cellEliminar = fila.insertCell(3);
  const btn = document.createElement("button");
  btn.innerText = "Eliminar";
  btn.style.backgroundColor = "#dc3545";
  btn.style.color = "#fff";
  btn.style.border = "none";
  btn.style.padding = "4px 8px";
  btn.style.borderRadius = "4px";
  btn.style.cursor = "pointer";
  btn.onclick = () => {
    // borrar arista del mapa
    const idxArista = aristas.indexOf(linea);
    if(idxArista !== -1) {
      aristas[idxArista].setMap(null);
      aristas.splice(idxArista,1);
    }
    // borrar label de arista
    const idxLabel = aristasLabels.indexOf(label);
    if(idxLabel !== -1){
      aristasLabels[idxLabel].setMap(null);
      aristasLabels.splice(idxLabel,1);
    }
    // borrar del grafo
    delete grafo[origen][destino];
    delete grafo[destino][origen];
    // borrar fila de tabla
    tabla.deleteRow(fila.rowIndex);
    // reiniciar dijkstra
    dijkstraCompleto = null;
    limpiarRutas();
  };
  cellEliminar.appendChild(btn);

  document.getElementById("inputOrigen").value = "";
  document.getElementById("inputDestino").value = "";
  document.getElementById("inputCosto").value = "";
}

/* ---------------- ETIQUETAS SOBRE NODOS ---------------- */
function limpiarNodeLabels() { nodeLabels.forEach(l=>l.setMap(null)); nodeLabels=[]; }
function ponerEtiquetaNodo(nodo,texto){
  const pos = markers[nodo].getPosition();
  const offsetLat = 0.0004;
  const label = new google.maps.Marker({
    position:{lat:pos.lat()+offsetLat,lng:pos.lng()},
    map,
    label:{text:texto,color:"#000",fontSize:"10px",fontWeight:"700"},
    icon:{path:google.maps.SymbolPath.CIRCLE, scale:0}
  });
  nodeLabels.push(label);
}

/* ---------------- GENERAR DIJKSTRA COMPLETO ---------------- */
function generarDijkstraCompleto(){
  limpiarRutas(); limpiarNodeLabels();
  if(!Object.keys(grafo).length){alert("No hay nodos"); return;}

  const inicioInput = (document.getElementById("inputInicio").value||"").trim().toUpperCase();
  const inicio = inicioInput || Object.keys(grafo)[0];
  dijkstraCompleto = dijkstra(grafo,inicio);

  const tablaRec = document.getElementById("tablaRecorrido");
  tablaRec.innerHTML="<tr><th>De</th><th>Hacia</th><th>Costo</th></tr>";

  let totalCosto = 0;
  let caminoCompleto = [];
  for(let n in markers){
    if(dijkstraCompleto.previos[n]){
      ponerEtiquetaNodo(n, `[${dijkstraCompleto.previos[n]},${dijkstraCompleto.distancias[n]}]`);
      const fila = tablaRec.insertRow();
      fila.insertCell(0).innerText = dijkstraCompleto.previos[n];
      fila.insertCell(1).innerText = n;
      fila.insertCell(2).innerText = grafo[dijkstraCompleto.previos[n]][n];
      totalCosto += grafo[dijkstraCompleto.previos[n]][n];
      dibujarRuta([dijkstraCompleto.previos[n],n],"#FF0000");
      caminoCompleto.push(dijkstraCompleto.previos[n], n);
    } else {
      ponerEtiquetaNodo(n,"[0,-]");
    }
  }

  // eliminar duplicados y mantener orden
  caminoCompleto = [...new Set(caminoCompleto)];

  document.getElementById("results").innerHTML=
    `Dijkstra completo desde <b>${inicio}</b>. Costo total: <b>${totalCosto}</b>. Camino: ${caminoCompleto.join(" → ")}`;
}

/* ---------------- ENCONTRAR RUTA ---------------- */
function encontrarRuta(){
  limpiarRutas(); limpiarNodeLabels();
  const inicio = (document.getElementById("inputInicio").value||"").trim().toUpperCase();
  const fin = (document.getElementById("inputFin").value||"").trim().toUpperCase();

  if(!inicio||!fin){alert("Escribe inicio y fin"); return;}
  if(!markers[inicio]||!markers[fin]){alert("Nodo no existe"); return;}
  if(!dijkstraCompleto){alert("Primero genera Dijkstra"); return;}

  const camino=[]; let costoTotal=0;
  let nodo=fin;
  while(nodo){
    camino.unshift(nodo);
    const prev=dijkstraCompleto.previos[nodo];
    if(prev) costoTotal+=grafo[prev][nodo];
    nodo=prev;
  }
  if(camino[0]!==inicio){alert("No hay camino"); return;}

  const tablaRec=document.getElementById("tablaRecorrido");
  tablaRec.innerHTML="<tr><th>De</th><th>Hacia</th><th>Costo</th></tr>";

  // llenar tabla con todos los tramos y mantener orden
  for(let i=0;i<camino.length-1;i++){
    const a=camino[i], b=camino[i+1];
    dibujarRuta([a,b],"#00FF00");
    const fila=tablaRec.insertRow();
    fila.insertCell(0).innerText=a;
    fila.insertCell(1).innerText=b;
    fila.insertCell(2).innerText=grafo[a][b];
  }

  camino.forEach(n=>{
    if(dijkstraCompleto.previos[n]) ponerEtiquetaNodo(n, `[${dijkstraCompleto.previos[n]},${dijkstraCompleto.distancias[n]}]`);
    else ponerEtiquetaNodo(n,"[0,-]");
  });

  document.getElementById("results").innerHTML=
    `Ruta encontrada ${inicio} → ${fin}. Costo total: <b>${costoTotal}</b>. Camino: ${camino.join(" → ")}`;
}

/* ---------------- DIJKSTRA ---------------- */
function dijkstra(g,inicio){
  const dist={}, prev={}, visit={};
  for(let n in g){ dist[n]=Infinity; prev[n]=null; visit[n]=false; }
  dist[inicio]=0;
  while(true){
    let minN=null;
    for(let n in dist) if(!visit[n]&&(minN===null||dist[n]<dist[minN])) minN=n;
    if(!minN) break;
    visit[minN]=true;
    for(let vecino in g[minN]){
      const alt=dist[minN]+g[minN][vecino];
      if(alt<dist[vecino]){ dist[vecino]=alt; prev[vecino]=minN; }
    }
  }
  return {distancias:dist, previos:prev};
}

/* ---------------- UTILS ---------------- */
function dibujarRuta(camino,color){
  const coords=camino.map(n=>markers[n].getPosition());
  const poly=new google.maps.Polyline({path:coords,geodesic:true,strokeColor:color,strokeOpacity:1,strokeWeight:4,map});
  routes.push(poly);
}
function limpiarRutas(){ routes.forEach(r=>r.setMap(null)); routes=[]; limpiarNodeLabels(); }
function limpiarTodo(){
  limpiarRutas();
  aristas.forEach(a=>a.setMap(null)); aristas=[]; 
  aristasLabels.forEach(l=>l.setMap(null)); aristasLabels=[];
  for(let n in markers) if(markers[n]) markers[n].setMap(null);
  markers={}; grafo={}; dijkstraCompleto=null;
  document.getElementById("tablaAristas").innerHTML="<tr><th>Origen</th><th>Destino</th><th>Costo</th><th>Eliminar</th></tr>";
  document.getElementById("tablaRecorrido").innerHTML="<tr><th>De</th><th>Hacia</th><th>Costo</th></tr>";
}
