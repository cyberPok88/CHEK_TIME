import assert from 'node:assert/strict'
import { describe, test } from 'vitest'
import {
  alternarSeleccion,
  paginasVisibles,
  rangoDePagina,
  siguienteOrden,
  totalDePaginas,
} from '@/lib/tabla'

describe('totalDePaginas', () => {
  test('redondea hacia arriba', () => {
    assert.equal(totalDePaginas(340, 25), 14)
    assert.equal(totalDePaginas(25, 25), 1)
    assert.equal(totalDePaginas(26, 25), 2)
  })

  test('una tabla vacia tiene una pagina', () => {
    assert.equal(totalDePaginas(0, 25), 1)
  })

  test('un tamano de pagina invalido no divide entre cero', () => {
    assert.equal(totalDePaginas(100, 0), 1)
    assert.equal(totalDePaginas(100, -5), 1)
  })
})

describe('rangoDePagina', () => {
  test('la primera pagina empieza en cero', () => {
    assert.deepEqual(rangoDePagina(1, 25, 340), { pagina: 1, desde: 0, hasta: 24 })
  })

  test('la segunda pagina continua donde termino la primera', () => {
    assert.deepEqual(rangoDePagina(2, 25, 340), { pagina: 2, desde: 25, hasta: 49 })
  })

  test('la ultima pagina se corta en el total', () => {
    assert.deepEqual(rangoDePagina(14, 25, 340), { pagina: 14, desde: 325, hasta: 339 })
  })

  test('una pagina fuera de rango se corrige, no se ignora', () => {
    assert.equal(rangoDePagina(99, 25, 340).pagina, 14)
    assert.equal(rangoDePagina(0, 25, 340).pagina, 1)
    assert.equal(rangoDePagina(-3, 25, 340).pagina, 1)
  })

  test('con cero filas el rango no es negativo', () => {
    assert.deepEqual(rangoDePagina(1, 25, 0), { pagina: 1, desde: 0, hasta: 0 })
  })
})

describe('siguienteOrden', () => {
  test('una columna nueva empieza ascendente', () => {
    assert.deepEqual(siguienteOrden({ columna: null, direccion: 'asc' }, 'fecha'), {
      columna: 'fecha',
      direccion: 'asc',
    })
  })

  test('cicla asc, desc y vuelve a ninguno', () => {
    const asc = siguienteOrden({ columna: 'fecha', direccion: 'asc' }, 'fecha')
    assert.equal(asc.direccion, 'desc')

    const desc = siguienteOrden(asc, 'fecha')
    assert.equal(desc.columna, null)
  })

  test('cambiar de columna reinicia el sentido', () => {
    assert.deepEqual(siguienteOrden({ columna: 'fecha', direccion: 'desc' }, 'nombre'), {
      columna: 'nombre',
      direccion: 'asc',
    })
  })
})

describe('alternarSeleccion', () => {
  test('simple reemplaza la seleccion', () => {
    assert.deepEqual(alternarSeleccion(['a'], 'b', 'simple'), ['b'])
  })

  test('simple deselecciona al repetir', () => {
    assert.deepEqual(alternarSeleccion(['a'], 'a', 'simple'), [])
  })

  test('multiple acumula sin duplicar', () => {
    assert.deepEqual(alternarSeleccion(['a'], 'b', 'multiple'), ['a', 'b'])
    assert.deepEqual(alternarSeleccion(['a', 'b'], 'b', 'multiple'), ['a'])
  })

  test('los ids se comparan como texto', () => {
    assert.deepEqual(alternarSeleccion(['9007199254740993'], '9007199254740994', 'multiple'), [
      '9007199254740993',
      '9007199254740994',
    ])
  })
})

describe('paginasVisibles', () => {
  test('con pocas paginas las muestra todas', () => {
    assert.deepEqual(paginasVisibles(1, 3), [1, 2, 3])
  })

  test('centra la ventana en la pagina actual', () => {
    assert.deepEqual(paginasVisibles(10, 20), [7, 8, 9, 10, 11, 12, 13])
  })

  test('no se sale por la izquierda', () => {
    assert.deepEqual(paginasVisibles(1, 20), [1, 2, 3, 4, 5, 6, 7])
  })

  test('no se sale por la derecha', () => {
    assert.deepEqual(paginasVisibles(20, 20), [14, 15, 16, 17, 18, 19, 20])
  })

  test('nunca devuelve cero ni negativos', () => {
    assert.ok(paginasVisibles(1, 1).every((numero) => numero >= 1))
  })
})
