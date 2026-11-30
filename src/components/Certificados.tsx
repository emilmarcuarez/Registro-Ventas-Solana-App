import { useCallback, useEffect, useState } from 'react';
import { address } from '@solana/kit';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { NEGOCIO_INICIAL } from '../config/interfaz';
import { enlaceTransaccion, traducir } from '../solana/tx';
import { leerRegistro, type RegistroUI } from '../solana/lecturas';
import {
  HITOS,
  METADATA_PROYECTO_URI,
  hitosPendientes,
  nombreCertificado,
  uriMetadata,
  type Emitido,
} from '../solana/certificados';
import {
  cambiarCongelamientoCertificado,
  crearColeccion,
  emitirCertificado,
  guardarConfig,
  leerCertificados,
  leerConfig,
  type ConfigReconocimientos,
} from '../solana/reconocimientos';

type VistaMetadata = {
  nombre: string;
  descripcion: string;
  imagen: string;
  esLocal?: boolean;
};

const enlaceCuenta = (direccion: string) =>
  'https://explorer.solana.com/address/' + direccion + '?cluster=devnet';

const corta = (direccion: string) => direccion.slice(0, 4) + '…' + direccion.slice(-4);

export function Certificados() {
  const wallet = useWallet();
  const { connection } = useConnection();
  const dueno = wallet.publicKey?.toBase58() ?? '';
  const [config, setConfig] = useState<ConfigReconocimientos | null>(null);
  const [negocio, setNegocio] = useState(NEGOCIO_INICIAL);
  const [uri, setUri] = useState('');
  const [coleccionExistente, setColeccionExistente] = useState('');
  const [registro, setRegistro] = useState<RegistroUI | null>(null);
  const [emitidos, setEmitidos] = useState<Emitido[]>([]);
  const [wallets, setWallets] = useState<Record<string, string>>({});
  const [ultimoCostoSol, setUltimoCostoSol] = useState<number | null>(null);
  const [vistaMetadata, setVistaMetadata] = useState<VistaMetadata | null>(null);
  const [errorMetadata, setErrorMetadata] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [fase, setFase] = useState('');
  const [resultado, setResultado] = useState<{ texto: string; firma: string } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const savedConfig = dueno ? leerConfig(dueno) : null;
    setConfig(savedConfig);
    setUri(savedConfig?.uri ?? '');
    setResultado(null);
    setError('');
  }, [dueno]);

  useEffect(() => {
    const candidateUri = uri.trim();
    if (!candidateUri) {
      setVistaMetadata(null);
      setErrorMetadata('');
      return;
    }
    let normalizedUri = '';
    try {
      normalizedUri = uriMetadata(candidateUri);
    } catch {
      setVistaMetadata(null);
      setErrorMetadata('');
      return;
    }
    const abortController = new AbortController();
    setErrorMetadata('');
    fetch(normalizedUri, { signal: abortController.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const payload = (await response.json()) as {
          name?: unknown;
          description?: unknown;
          image?: unknown;
        };
        if (typeof payload.image !== 'string' || !payload.image.trim()) {
          throw new Error('El JSON no contiene una URL de imagen.');
        }
        setVistaMetadata({
          nombre:
            typeof payload.name === 'string' && payload.name.trim()
              ? payload.name
              : 'Sin nombre',
          descripcion: typeof payload.description === 'string' ? payload.description : '',
          imagen: payload.image,
          esLocal: false,
        });
      })
      .catch(async (caughtError) => {
        if (abortController.signal.aborted) return;
        if (normalizedUri === METADATA_PROYECTO_URI) {
          try {
            const localResponse = await fetch('/metadata-nft/metadata.json', {
              signal: abortController.signal,
            });
            if (localResponse.ok) {
              const localPayload = (await localResponse.json()) as {
                name?: unknown;
                description?: unknown;
                image?: unknown;
              };
              if (typeof localPayload.image === 'string' && localPayload.image.trim()) {
                setVistaMetadata({
                  nombre:
                    typeof localPayload.name === 'string' && localPayload.name.trim()
                      ? localPayload.name
                      : 'Sin nombre',
                  descripcion:
                    typeof localPayload.description === 'string'
                      ? localPayload.description
                      : '',
                  imagen: localPayload.image,
                  esLocal: true,
                });
                setErrorMetadata('');
                return;
              }
            }
          } catch {
            if (abortController.signal.aborted) return;
          }
        }
        setVistaMetadata(null);
        setErrorMetadata(
          caughtError instanceof Error
            ? 'No pudimos previsualizar la metadata pública todavía (' + caughtError.message + ').'
            : 'No pudimos previsualizar la metadata.',
        );
      });
    return () => abortController.abort();
  }, [uri]);

  const cargar = useCallback(async () => {
    if (!dueno || !config) return;
    try {
      const [registroData, certificadosEmitidos] = await Promise.all([
        leerRegistro(negocio.trim(), address(dueno)),
        leerCertificados(config.coleccion),
      ]);
      setRegistro(registroData);
      setEmitidos(certificadosEmitidos);
    } catch (caughtError) {
      setError(traducir(caughtError));
    }
  }, [dueno, config, negocio]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  function actualizar(nuevaConfig: ConfigReconocimientos | null) {
    guardarConfig(dueno, nuevaConfig);
    setConfig(nuevaConfig);
  }

  const estado = {
    onEstado: (etapa: 'firma' | 'confirmacion') =>
      setFase(
        etapa === 'firma'
          ? 'Revisa la solicitud en tu wallet…'
          : 'Esperando confirmación de la red…',
      ),
  };

  async function ejecutar(accion: () => Promise<{ texto: string; firma: string }>) {
    setOcupado(true);
    setError('');
    setResultado(null);
    setFase('Preparando…');
    try {
      setResultado(await accion());
      await cargar();
    } catch (caughtError) {
      setError(traducir(caughtError));
    } finally {
      setOcupado(false);
      setFase('');
    }
  }

  const crear = (formEvent: React.FormEvent) => {
    formEvent.preventDefault();
    ejecutar(async () => {
      const created = await crearColeccion(wallet, connection, negocio, uri, estado);
      actualizar({ coleccion: created.coleccion, uri: created.uri });
      return { texto: 'Colección creada.', firma: created.firma };
    });
  };

  const emitir = (idCliente: number, hito: number) =>
    ejecutar(async () => {
      const emitted = await emitirCertificado(
        wallet,
        connection,
        config!,
        negocio,
        idCliente,
        hito,
        wallets[idCliente + ':' + hito] ?? '',
        estado,
      );
      setUltimoCostoSol(emitted.costoSol);
      return {
        texto: `${nombreCertificado(hito)} emitido. Costo: ${emitted.costoSol.toFixed(6)} SOL.`,
        firma: emitted.firma,
      };
    });

  const alternarCongelamiento = (certificado: Emitido) =>
    ejecutar(async () => {
      const siguienteEstado = !certificado.congelado;
      const updated = await cambiarCongelamientoCertificado(
        wallet,
        connection,
        config!.coleccion,
        certificado.direccion,
        siguienteEstado,
        estado,
      );
      return {
        texto: `${certificado.nombreAsset} ${updated.congelado ? 'congelado' : 'descongelado'} por la autoridad de la colección.`,
        firma: updated.firma,
      };
    });

  const pendientes =
    registro && config
      ? registro.clientes.flatMap((clienteItem) =>
          hitosPendientes(
            registro.direccion,
            clienteItem.idCliente,
            clienteItem.compras,
            emitidos,
          ).map((hito) => ({ cliente: clienteItem, hito })),
        )
      : [];

  const nombreDe = (idCliente: number) =>
    registro?.clientes.find((clienteItem) => clienteItem.idCliente === idCliente)?.nombre ??
    '#' + idCliente;

  const congeladosTotal = emitidos.filter((certificado) => certificado.congelado).length;
  const propietariosUnicos = new Set(emitidos.map((certificado) => certificado.owner)).size;

  return (
    <>
      <div className="section-heading">
        <div>
          <p className="eyebrow">METAPLEX CORE · NFT</p>
          <h2>Reconocimientos por compras</h2>
        </div>
        <span className="tag">Hitos: {HITOS.join(', ')} compras</span>
      </div>
      {!wallet.publicKey ? (
        <section className="panel">
          <p className="help">Conecta la wallet que es autoridad de tu registro.</p>
        </section>
      ) : (
        <>
          <div className="two-columns">
            <section className="panel">
              <div className="panel-heading">
                <h3>Colección</h3>
                <span className="small-note">Con firma</span>
              </div>
              <label>
                Nombre del negocio
                <input
                  value={negocio}
                  onChange={(changeEvent) => setNegocio(changeEvent.target.value)}
                  disabled={ocupado}
                />
              </label>
              {!config ? (
                <>
                  <form onSubmit={crear}>
                    <fieldset disabled={ocupado}>
                      <label>
                        URL de la metadata (JSON público)
                        <input
                          value={uri}
                          onChange={(changeEvent) => setUri(changeEvent.target.value)}
                          placeholder={METADATA_PROYECTO_URI}
                          spellCheck={false}
                          required
                        />
                        <span className="help">
                          Se usa para la colección y para cada certificado. Un enlace github.com/…/blob/… se convierte a raw.
                        </span>
                      </label>
                      <div className="inline-actions">
                        <button
                          type="button"
                          className="button secondary"
                          disabled={ocupado}
                          onClick={() => setUri(METADATA_PROYECTO_URI)}
                        >
                          Usar metadata del proyecto
                        </button>
                        <button className="button primary">
                          {ocupado ? 'Creando…' : 'Crear colección'}
                        </button>
                      </div>
                    </fieldset>
                  </form>
                  <details className="technical-details">
                    <summary>Usar una colección que ya creaste</summary>
                    <label>
                      Dirección de la colección
                      <input
                        value={coleccionExistente}
                        onChange={(changeEvent) => setColeccionExistente(changeEvent.target.value)}
                        spellCheck={false}
                      />
                    </label>
                    <button
                      className="button secondary"
                      disabled={!coleccionExistente.trim() || !uri.trim()}
                      onClick={() => {
                        try {
                          actualizar({
                            coleccion: coleccionExistente.trim(),
                            uri: uriMetadata(uri),
                          });
                        } catch (caughtError) {
                          setError(traducir(caughtError));
                        }
                      }}
                    >
                      Usar esta colección
                    </button>
                  </details>
                </>
              ) : (
                <>
                  <p className="label">Colección</p>
                  <a href={enlaceCuenta(config.coleccion)} target="_blank" rel="noreferrer">
                    <code className="address">{config.coleccion}</code>
                  </a>
                  <label>
                    Metadata de los certificados
                    <input
                      value={uri}
                      onChange={(changeEvent) => setUri(changeEvent.target.value)}
                      spellCheck={false}
                    />
                  </label>
                  <div className="inline-actions">
                    <button
                      type="button"
                      className="button secondary"
                      disabled={ocupado || uri === METADATA_PROYECTO_URI}
                      onClick={() => setUri(METADATA_PROYECTO_URI)}
                    >
                      Usar metadata del proyecto
                    </button>
                    <button
                      className="button secondary"
                      disabled={ocupado || uri === config.uri}
                      onClick={() => {
                        try {
                          const normalizedUri = uriMetadata(uri);
                          actualizar({ ...config, uri: normalizedUri });
                          setUri(normalizedUri);
                        } catch (caughtError) {
                          setError(traducir(caughtError));
                        }
                      }}
                    >
                      Guardar metadata
                    </button>
                    <button className="text-button" onClick={() => actualizar(null)}>
                      Configurar otra colección
                    </button>
                  </div>
                </>
              )}
              {vistaMetadata && (
                <div className="metadata-preview">
                  <img src={vistaMetadata.imagen} alt={vistaMetadata.nombre} />
                  <div>
                    <p className="label">Vista previa de metadata</p>
                    <strong>{vistaMetadata.nombre}</strong>
                    {vistaMetadata.descripcion && (
                      <p className="help">{vistaMetadata.descripcion}</p>
                    )}
                    {vistaMetadata.esLocal && (
                      <p className="help">
                        Vista previa local: haz git push de taller-3-reconocimientos para publicar esta URL en GitHub.
                      </p>
                    )}
                  </div>
                </div>
              )}
              {errorMetadata && <p className="help">{errorMetadata}</p>}
            </section>
            <section className="panel">
              <div className="panel-heading">
                <h3>Pendientes</h3>
                <span className="small-note">Clientes que ya alcanzaron un hito</span>
              </div>
              {!config ? (
                <p className="help">Crea la colección primero.</p>
              ) : !registro ? (
                <p className="help">No se encontró el registro de “{negocio}” para esta wallet.</p>
              ) : pendientes.length === 0 ? (
                <p className="help">
                  No hay reconocimientos pendientes. Las ventas con wallet de reconocimiento los emiten automáticamente.
                </p>
              ) : (
                pendientes.map(({ cliente, hito }) => (
                  <div key={cliente.idCliente + ':' + hito} className="two-fields">
                    <label>
                      {cliente.nombre} · {nombreCertificado(hito)}
                      <input
                        value={wallets[cliente.idCliente + ':' + hito] ?? ''}
                        onChange={(changeEvent) =>
                          setWallets({
                            ...wallets,
                            [cliente.idCliente + ':' + hito]: changeEvent.target.value,
                          })
                        }
                        placeholder="Wallet del cliente"
                        spellCheck={false}
                        autoComplete="off"
                        disabled={ocupado}
                      />
                    </label>
                    <button
                      className="button"
                      disabled={ocupado || !(wallets[cliente.idCliente + ':' + hito] ?? '').trim()}
                      onClick={() => emitir(cliente.idCliente, hito)}
                    >
                      Emitir
                    </button>
                  </div>
                ))
              )}
            </section>
          </div>
          {ocupado && (
            <p className="notice information" role="status">
              {fase}
            </p>
          )}
          {resultado && (
            <p className="notice success" role="status">
              <strong>{resultado.texto}</strong>
              <br />
              <a href={enlaceTransaccion(resultado.firma)} target="_blank" rel="noreferrer">
                Ver transacción en Explorer
              </a>
            </p>
          )}
          {error && (
            <p className="notice error" role="alert">
              {error}
            </p>
          )}
          {config && (
            <section className="panel">
              <div className="panel-heading">
                <h3>Emitidos</h3>
                <button className="text-button" onClick={cargar} disabled={ocupado}>
                  Actualizar
                </button>
              </div>
              {emitidos.length > 0 && (
                <div className="certificate-stats">
                  <div>
                    <span className="label">Total emitidos</span>
                    <strong>{emitidos.length}</strong>
                  </div>
                  <div>
                    <span className="label">Congelados</span>
                    <strong>{congeladosTotal}</strong>
                  </div>
                  <div>
                    <span className="label">Propietarios únicos</span>
                    <strong>{propietariosUnicos}</strong>
                  </div>
                  {ultimoCostoSol !== null && (
                    <div>
                      <span className="label">Último costo medido</span>
                      <strong>{ultimoCostoSol.toFixed(6)} SOL</strong>
                    </div>
                  )}
                </div>
              )}
              {emitidos.length === 0 ? (
                <p className="help">Todavía no hay certificados en esta colección.</p>
              ) : (
                <div className="certificate-grid">
                  {emitidos.map((certificado) => (
                    <article key={certificado.direccion} className="certificate-card">
                      <header>
                        <div>
                          <strong>{certificado.nombreAsset || nombreCertificado(certificado.hito)}</strong>
                          <span className="small-note">
                            {certificado.nombreCliente || nombreDe(certificado.cliente)} · Cliente #{certificado.cliente} · Hito {certificado.hito}
                          </span>
                        </div>
                        <span
                          className={
                            certificado.congelado ? 'status-pill frozen' : 'status-pill thawed'
                          }
                        >
                          {certificado.congelado ? 'Congelado' : 'Descongelado'}
                        </span>
                      </header>
                      <div className="certificate-meta">
                        <span>
                          Propietario:{' '}
                          <a href={enlaceCuenta(certificado.owner)} target="_blank" rel="noreferrer">
                            <code>{corta(certificado.owner)}</code>
                          </a>
                        </span>
                        <span>
                          Asset:{' '}
                          <a href={enlaceCuenta(certificado.direccion)} target="_blank" rel="noreferrer">
                            <code>{corta(certificado.direccion)}</code>
                          </a>
                        </span>
                        <span>Autoridad freeze: {certificado.autoridadCongelamiento}</span>
                      </div>
                      <div className="inline-actions">
                        <button
                          type="button"
                          className="button secondary"
                          disabled={ocupado}
                          onClick={() => alternarCongelamiento(certificado)}
                        >
                          {certificado.congelado ? 'Descongelar' : 'Congelar'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
      <aside className="explanation">
        <strong>Cada certificado es una cuenta.</strong>
        <p>
          Con Metaplex Core cada reconocimiento es un Asset: una cuenta propia con dueño, metadata y atributos on-chain (hito, cliente y registro). El negocio paga su renta y el plugin PermanentFreezeDelegate nace congelado con autoridad UpdateAuthority, por lo que el negocio puede descongelarlo o volverlo a congelar.
        </p>
      </aside>
    </>
  );
}
